<script setup lang="ts">
/**
 * A Spatial Area's floor plan, edited inside the area's page (D-114), from the floor plan editor of D-102: the image
 * with its points (drag, arrow keys, "+ Add point" creating a point of interest in this area), the placed points with
 * their coordinates, and what can still be placed, this area's own points and sub-areas first. It runs as the page's
 * companion editor (D-115): the area's Save or Apply changes saves it too, and activating the area activates it.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import AssetPickerDialog from "@/components/media/AssetPickerDialog.vue";
import StatusChip from "@/components/StatusChip.vue";
import { listAssets, type Asset } from "@/platform/assets";
import {
  changeFloorPlanStatus,
  fetchFloorPlan,
  fetchFloorPlanReferences,
  floorPlanFromResponse,
  floorPlanWorkingCopyPayload,
  updateFloorPlan,
  type FloorPlan,
  type UpdateFloorPlanInput,
} from "@/platform/floorPlans";
import type { ProjectLanguage } from "@/platform/languages";
import type { PlaceableType } from "@/platform/maps";
import { listPlaces, placeTitle, type Place } from "@/platform/places";
import { listPois, poiTitle, type Poi } from "@/platform/pois";
import { showToast } from "@/stores/toast";
import { useResourceEditor, type ResourceEditor } from "@/workspace/useResourceEditor";
import AddPointDialog from "@/views/workspace/maps/AddPointDialog.vue";

const props = defineProps<{
  projectId: string;
  planId: string;
  /** The area the plan belongs to: new points are created in it, and its points are offered first. */
  areaId: string;
  areaLabel: string;
  languages: ProjectLanguage[];
  defaultLanguage: string | null;
}>();
const emit = defineEmits<{ editor: [editor: ResourceEditor<FloorPlan> | null] }>();

const pois = ref<Poi[]>([]);
const places = ref<Place[]>([]);
const assets = ref<Asset[]>([]);

interface PositionForm {
  key: string;
  resourceType: PlaceableType;
  resourceId: string;
  x: string;
  y: string;
  rotation: string;
}

const form = reactive({ internalName: "", assetId: "", placeId: "", positions: [] as PositionForm[] });
const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const unit = (v: string) => Math.min(1, Math.max(0, Number(v) || 0));

function input(): Omit<UpdateFloorPlanInput, "version"> {
  return {
    internalName: form.internalName.trim(),
    assetId: form.assetId,
    placeId: form.placeId || null,
    positions: form.positions.map((p) => ({
      resourceType: p.resourceType,
      resourceId: p.resourceId,
      x: Number(p.x),
      y: Number(p.y),
      rotation: p.rotation.trim() === "" ? null : Number(p.rotation),
    })),
  };
}

const editor = useResourceEditor<FloorPlan>({
  kind: "floor plan",
  companion: true,
  source: () => props.planId,
  languages: computed(() => props.languages),
  defaultLanguage: computed(() => props.defaultLanguage),
  async load() {
    const [plan, allPois, allPlaces, library] = await Promise.all([
      fetchFloorPlan(props.projectId, props.planId),
      listPois(props.projectId),
      listPlaces(props.projectId),
      listAssets(props.projectId),
    ]);
    pois.value = allPois;
    places.value = allPlaces;
    assets.value = library;
    return plan;
  },
  save: (plan, version) => updateFloorPlan(props.projectId, plan.id, { version, ...input() }),
  workingCopy: {
    kind: "floor-plans",
    projectId: () => props.projectId,
    payload: () => floorPlanWorkingCopyPayload(input()),
    fromResponse: floorPlanFromResponse,
  },
  changeStatus: (plan, target, version) => changeFloorPlanStatus(props.projectId, plan.id, target, version),
  loadReferences: (plan) => fetchFloorPlanReferences(props.projectId, plan.id),
  resetForm(plan) {
    form.internalName = plan.internalName;
    form.assetId = plan.assetId;
    form.placeId = plan.placeId ?? "";
    form.positions = plan.positions.map((p) => ({
      key: `${p.resourceType}:${p.resourceId}`,
      resourceType: p.resourceType,
      resourceId: p.resourceId,
      x: str(p.x),
      y: str(p.y),
      rotation: str(p.rotation),
    }));
  },
  ensureLanguageRows: () => {},
  formState: () => form,
  validate() {
    const found: Record<string, string> = {};
    const checkUnit = (path: string, v: string) => {
      const n = Number(v);
      if (!v.trim() || Number.isNaN(n) || n < 0 || n > 1) found[path] = "A value from 0 to 1.";
    };
    form.positions.forEach((p, i) => {
      checkUnit(`positions[${i}].x`, p.x);
      checkUnit(`positions[${i}].y`, p.y);
      const r = p.rotation.trim();
      if (r && (!/^\d+$/.test(r) || Number(r) > 359)) found[`positions[${i}].rotation`] = "Degrees from 0 to 359.";
    });
    return found;
  },
  describePath(path) {
    const position = /^positions\[(\d+)\]/.exec(path);
    if (position) {
      const p = form.positions[Number(position[1])];
      return p ? `Floor plan: ${title(p.resourceType, p.resourceId)}` : `Floor plan: point ${Number(position[1]) + 1}`;
    }
    return { internalName: "Floor plan name", assetId: "Floor plan image", placeId: "Floor plan area" }[path] ?? path;
  },
});
onMounted(() => emit("editor", editor as ResourceEditor<FloorPlan>));
onBeforeUnmount(() => emit("editor", null));

const readonly = computed(() => !editor.editable);
const poiById = computed(() => new Map(pois.value.map((p) => [p.id, p])));
const placeById = computed(() => new Map(places.value.map((p) => [p.id, p])));
function title(type: PlaceableType, id: string): string {
  if (type === "POI") {
    const poi = poiById.value.get(id);
    return poi ? poiTitle(poi, props.defaultLanguage) : "Unavailable point of interest";
  }
  const place = placeById.value.get(id);
  return place ? placeTitle(place, null, props.defaultLanguage) : "Unavailable area";
}
const kindLabel = (type: PlaceableType) => (type === "POI" ? "Point of interest" : "Area");

const asset = computed(() => assets.value.find((a) => a.id === form.assetId) ?? null);

/** This area and the areas inside it, for "in this area" first. */
const ownAreas = computed(() => {
  const ids = new Set([props.areaId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of places.value) if (p.parentPlaceId && ids.has(p.parentPlaceId) && !ids.has(p.id)) (ids.add(p.id), (grew = true));
  }
  return ids;
});
const unplaced = computed(() => {
  const placed = new Set(form.positions.map((p) => p.key));
  const all = [
    ...pois.value.filter((p) => p.status !== "ARCHIVED").map((p) => ({ type: "POI" as const, id: p.id, own: !!p.placeId && ownAreas.value.has(p.placeId) })),
    ...places.value
      .filter((p) => p.status !== "ARCHIVED" && p.id !== props.areaId)
      .map((p) => ({ type: "PLACE" as const, id: p.id, own: ownAreas.value.has(p.id) })),
  ].filter((r) => !placed.has(`${r.type}:${r.id}`));
  return { own: all.filter((r) => r.own), others: all.filter((r) => !r.own) };
});

function place(type: PlaceableType, id: string) {
  form.positions.push({ key: `${type}:${id}`, resourceType: type, resourceId: id, x: "0.5", y: "0.5", rotation: "" });
  showToast("Placed on the plan", `${title(type, id)} sits in the middle; drag it to where it is.`);
}

// Dragging on the image: markers move with the pointer, in normalized coordinates.
const plane = ref<HTMLDivElement | null>(null);
const drag = ref<string | null>(null);
function startDrag(event: PointerEvent, key: string) {
  if (readonly.value) return;
  drag.value = key;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function onDrag(event: PointerEvent) {
  if (!drag.value || !plane.value) return;
  const r = plane.value.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width)).toFixed(4);
  const y = Math.min(1, Math.max(0, (event.clientY - r.top) / r.height)).toFixed(4);
  const p = form.positions.find((q) => q.key === drag.value);
  if (p) Object.assign(p, { x, y });
}
function nudge(event: KeyboardEvent, p: { x: string; y: string }) {
  if (readonly.value) return;
  const step = event.shiftKey ? 0.05 : 0.01;
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  p.x = unit(String(Number(p.x) + move[0])).toFixed(4);
  p.y = unit(String(Number(p.y) + move[1])).toFixed(4);
}

// "+ Add point" (D-102): a click on the plan opens the dialog for that spot; from the keyboard it opens at once.
const defaultLanguageInfo = computed(() => props.languages.find((l) => l.isDefault) ?? null);
const adding = ref(false);
const pendingSpot = ref<{ x: string; y: string } | null>(null);
function toggleAdding(event: MouseEvent) {
  if (adding.value) return void (adding.value = false);
  if (event.detail === 0) pendingSpot.value = { x: "0.5000", y: "0.5000" };
  else adding.value = true;
}
function onPlaneClick(event: MouseEvent) {
  if (!adding.value || !plane.value || (event.target as HTMLElement).closest("button")) return;
  const r = plane.value.getBoundingClientRect();
  pendingSpot.value = {
    x: Math.min(1, Math.max(0, (event.clientX - r.left) / r.width)).toFixed(4),
    y: Math.min(1, Math.max(0, (event.clientY - r.top) / r.height)).toFixed(4),
  };
  adding.value = false;
}
function onPointCreated(poi: Poi) {
  const spot = pendingSpot.value ?? { x: "0.5000", y: "0.5000" };
  pendingSpot.value = null;
  pois.value.push(poi);
  form.positions.push({ key: `POI:${poi.id}`, resourceType: "POI", resourceId: poi.id, x: spot.x, y: spot.y, rotation: "" });
  showToast("Point created", `${poiTitle(poi, props.defaultLanguage)} is on the plan. Save to keep its spot, then add its texts and media.`);
}
function onKey(event: KeyboardEvent) {
  if (event.key === "Escape" && adding.value) adding.value = false;
}
watch(adding, (on) => (on ? window.addEventListener("keydown", onKey) : window.removeEventListener("keydown", onKey)));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
watch(readonly, (ro) => {
  if (ro) adding.value = false;
});

const pickingImage = ref(false);
function onPickImage(a: Asset) {
  form.assetId = a.id;
  pickingImage.value = false;
}

function errorAt(prefix: string): string | undefined {
  const messages = Object.entries(editor.errors).filter(([p]) => p.startsWith(prefix)).map(([, m]) => m);
  return messages.length ? messages.join(" ") : undefined;
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p v-if="editor.loading" class="text-xs text-muted-foreground" role="status">Loading the floor plan…</p>
    <p v-else-if="editor.loadError" role="alert" class="text-xs font-semibold text-destructive">
      The floor plan could not be loaded. {{ editor.loadError.message }}
      <button type="button" class="ml-1 font-bold text-primary underline" @click="editor.load()">Try again</button>
    </p>
    <template v-else-if="editor.resource">
      <div v-if="editor.pendingDraft" role="status" class="flex flex-wrap items-center gap-2 rounded-md bg-[rgba(76,29,139,0.06)] px-3 py-2 text-xs">
        <span class="flex-1">Unsaved floor plan changes from {{ new Date(editor.pendingDraft.savedAt).toLocaleString() }} are kept in this browser.</span>
        <button type="button" class="font-bold text-primary" :disabled="!editor.editable" @click="editor.restoreDraft()">Restore</button>
        <button type="button" class="font-bold text-destructive" @click="editor.discardDraft()">Discard</button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <StatusChip :status="editor.resource.status" />
        <StatusChip v-if="editor.workingCopy" status="PENDING" label="Pending changes" />
        <span class="flex-1 text-xs text-muted-foreground">
          <template v-if="adding">Click on the plan where the new point is · Esc cancels</template>
          <template v-else>{{ asset ? asset.internalName : "No image" }} · drag the points to where they are</template>
        </span>
        <button
          v-if="!readonly && asset"
          type="button"
          class="rounded-full px-3 py-1 text-xs font-bold"
          :class="adding ? 'border bg-white text-gray-700' : 'bg-primary text-white'"
          :aria-pressed="adding"
          :disabled="!defaultLanguageInfo"
          @click="toggleAdding"
        >
          {{ adding ? "Cancel" : "+ Add point" }}
        </button>
        <button v-if="!readonly" type="button" class="rounded-full border bg-white px-3 py-1 text-xs font-bold text-gray-700" @click="pickingImage = true">
          Replace image
        </button>
      </div>

      <div
        v-if="asset"
        ref="plane"
        class="relative w-full select-none overflow-hidden rounded-lg border bg-muted"
        :class="{ 'cursor-crosshair ring-2 ring-primary ring-offset-2': adding }"
        @click="onPlaneClick"
        @pointermove="onDrag"
        @pointerup="drag = null"
        @pointercancel="drag = null"
      >
        <img :src="asset.url" :alt="`Floor plan of ${areaLabel}`" class="block w-full" draggable="false" />
        <button
          v-for="(p, index) in form.positions"
          :key="p.key"
          type="button"
          class="absolute flex h-[1.625rem] w-[1.625rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary text-xs font-extrabold text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          :class="readonly ? 'cursor-default' : 'cursor-grab touch-none'"
          :style="{ left: `${unit(p.x) * 100}%`, top: `${unit(p.y) * 100}%`, transform: `translate(-50%, -50%) rotate(${Number(p.rotation) || 0}deg)` }"
          :aria-label="`${index + 1}. ${title(p.resourceType, p.resourceId)}: arrow keys move it`"
          :title="title(p.resourceType, p.resourceId)"
          @pointerdown="startDrag($event, p.key)"
          @keydown="nudge($event, p)"
        >
          {{ index + 1 }}
        </button>
        <span
          v-if="pendingSpot"
          class="pointer-events-none absolute h-[1.625rem] w-[1.625rem] -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-2 border-dashed border-primary bg-primary/20"
          :style="{ left: `${Number(pendingSpot.x) * 100}%`, top: `${Number(pendingSpot.y) * 100}%` }"
          aria-hidden="true"
        />
      </div>
      <p v-else class="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        The plan image is not available. Replace it from the media library.
      </p>

      <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">
        <section class="overflow-hidden rounded-lg border">
          <h3 class="border-b px-3.5 py-2.5 text-2xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">
            On the plan ({{ form.positions.length }})
          </h3>
          <ol>
            <li v-for="(p, index) in form.positions" :key="p.key" class="border-b border-gray-100 px-3.5 py-2.5 last:border-b-0">
              <div class="flex items-center gap-2">
                <span class="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-primary text-2xs font-extrabold text-white">{{ index + 1 }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-bold">{{ title(p.resourceType, p.resourceId) }}</span>
                  <span class="block text-2xs text-muted-foreground">{{ kindLabel(p.resourceType) }}</span>
                </span>
                <RouterLink
                  v-if="p.resourceType === 'POI'"
                  :to="{ name: 'poi-editor', params: { projectId, poiId: p.resourceId } }"
                  class="text-2xs font-bold text-primary no-underline hover:opacity-75"
                >
                  Edit<span class="sr-only"> {{ title(p.resourceType, p.resourceId) }}</span>
                </RouterLink>
                <button v-if="!readonly" type="button" class="text-2xs font-bold text-destructive" @click="form.positions.splice(index, 1)">Remove</button>
              </div>
              <div class="mt-1.5 grid grid-cols-3 gap-2 pl-7">
                <label class="flex flex-col gap-0.5 text-2xs font-bold uppercase text-muted-foreground">x<input v-model="p.x" :readonly="readonly" inputmode="decimal" class="field-input compact" /></label>
                <label class="flex flex-col gap-0.5 text-2xs font-bold uppercase text-muted-foreground">y<input v-model="p.y" :readonly="readonly" inputmode="decimal" class="field-input compact" /></label>
                <label class="flex flex-col gap-0.5 text-2xs font-bold uppercase text-muted-foreground">Rotation °<input v-model="p.rotation" :readonly="readonly" inputmode="numeric" class="field-input compact" /></label>
              </div>
              <p v-if="errorAt(`positions[${index}]`)" class="mt-1 pl-7 text-xs font-semibold text-destructive">⚠ {{ errorAt(`positions[${index}]`) }}</p>
            </li>
          </ol>
          <p v-if="!form.positions.length" class="px-3.5 py-3 text-xs text-muted-foreground">
            Nothing on the plan yet. Use "+ Add point" and click on the plan, or place something from the list beside.
          </p>
        </section>

        <section class="overflow-hidden rounded-lg border">
          <h3 class="border-b px-3.5 py-2.5 text-2xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">
            In {{ areaLabel }}, not on the plan ({{ unplaced.own.length }})
          </h3>
          <ul class="max-h-[20rem] overflow-y-auto">
            <li v-for="u in unplaced.own" :key="`${u.type}:${u.id}`" class="flex items-center gap-2 border-b border-gray-100 px-3.5 py-2 last:border-b-0">
              <span class="min-w-0 flex-1">
                <span class="block truncate text-xs font-bold">{{ title(u.type, u.id) }}</span>
                <span class="block text-2xs text-muted-foreground">{{ kindLabel(u.type) }}</span>
              </span>
              <button v-if="!readonly" type="button" class="text-2xs font-bold uppercase tracking-[0.06em] text-primary" @click="place(u.type, u.id)">Place</button>
            </li>
          </ul>
          <p v-if="!unplaced.own.length" class="px-3.5 py-3 text-xs text-muted-foreground">Everything in this area is on the plan.</p>
          <details v-if="unplaced.others.length" class="border-t">
            <summary class="cursor-pointer px-3.5 py-2 text-xs font-bold text-primary">Elsewhere in the project ({{ unplaced.others.length }})</summary>
            <ul class="max-h-[16rem] overflow-y-auto">
              <li v-for="u in unplaced.others" :key="`o-${u.type}:${u.id}`" class="flex items-center gap-2 border-t border-gray-100 px-3.5 py-2">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-bold">{{ title(u.type, u.id) }}</span>
                  <span class="block text-2xs text-muted-foreground">{{ kindLabel(u.type) }}</span>
                </span>
                <button v-if="!readonly" type="button" class="text-2xs font-bold uppercase tracking-[0.06em] text-primary" @click="place(u.type, u.id)">Place</button>
              </li>
            </ul>
          </details>
        </section>
      </div>
    </template>

    <AddPointDialog
      v-if="pendingSpot && defaultLanguageInfo"
      :project-id="projectId"
      :default-language="defaultLanguageInfo"
      :place-id="areaId"
      :place-label="areaLabel"
      @close="pendingSpot = null"
      @created="onPointCreated"
    />
    <AssetPickerDialog
      v-if="pickingImage"
      :project-id="projectId"
      title="Choose the plan image"
      :assets="assets"
      :accept="['FLOOR_PLAN', 'IMAGE']"
      @close="pickingImage = false"
      @pick="onPickImage"
      @uploaded="assets.unshift($event)"
    />
  </div>
</template>

<style scoped>
.compact {
  padding: 0.3125rem 0.5rem;
  font-size: 0.75rem;
}
</style>
