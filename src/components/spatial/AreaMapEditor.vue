<script setup lang="ts">
/**
 * A Spatial Area's geographic map, edited inside the area's page (D-114), from the map editor (D-086 to D-092): the
 * visitor map with Edit bounds and draggable pins, what is placed and what can still be placed (this area's points
 * and sub-areas first), and the map settings (visibility, visitor filter, initial view, bounds) folded under the map.
 * It runs as the page's companion editor (D-115): the area's Save or Apply changes saves it too.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import CategoryIcon from "@/components/CategoryIcon.vue";
import StatusChip from "@/components/StatusChip.vue";
import type { Bounds } from "@/components/map/GeoMapCanvas.vue";
import VisitorMap, { type VisitorMapItem } from "@/components/map/VisitorMap.vue";
import { filterCategories as visitorFilterCategories, shownBySettings as isShown, visitorMapItems } from "@/components/map/visitorMapItems";
import { categoryTree, listCategories, type Category, type CategoryScope } from "@/platform/categories";
import {
  changeMapStatus,
  fetchMap,
  fetchMapReferences,
  mapFromResponse,
  mapWorkingCopyPayload,
  updateMap,
  type GeoMap,
  type PlaceableType,
  type UpdateMapInput,
} from "@/platform/maps";
import { listPlaces, placeTitle, type Place } from "@/platform/places";
import { listPois, poiTitle, type Poi } from "@/platform/pois";
import type { ProjectLanguage } from "@/platform/languages";
import { listRoutes, routeTitle, type Route } from "@/platform/routes";
import { useRouter } from "vue-router";
import { showToast } from "@/stores/toast";
import { referenceLink } from "@/workspace/referenceLinks";
import { useResourceEditor, type ResourceEditor } from "@/workspace/useResourceEditor";

const props = defineProps<{
  projectId: string;
  mapId: string;
  /** The area the map belongs to: its points and sub-areas are offered first. */
  areaId: string;
  areaLabel: string;
  languages: ProjectLanguage[];
  defaultLanguage: string | null;
}>();
const emit = defineEmits<{ editor: [editor: ResourceEditor<GeoMap> | null] }>();
const projectId = computed(() => props.projectId);
const languages = computed(() => props.languages);
const defaultLanguage = computed(() => props.defaultLanguage);

const pois = ref<Poi[]>([]);
const places = ref<Place[]>([]);
const routes = ref<Route[]>([]);
const categories = ref<Category[]>([]);
const canvas = ref<InstanceType<typeof VisitorMap> | null>(null);
const router = useRouter();

interface PlacementForm {
  key: string;
  resourceType: PlaceableType;
  resourceId: string;
  lat: string;
  lng: string;
}

const form = reactive({
  internalName: "",
  placeId: "",
  lat: "",
  lng: "",
  zoom: "",
  minLat: "",
  minLng: "",
  maxLat: "",
  maxLng: "",
  showPois: true,
  showRoutes: true,
  hiddenCategoryIds: [] as string[],
  visitorFilter: true,
  placements: [] as PlacementForm[],
});

const num = (v: string) => (v.trim() === "" ? null : Number(v));
const str = (v: number | null) => (v === null || v === undefined ? "" : String(v));
const FIELD_NAMES: Record<string, string> = {
  internalName: "Name",
  placeId: "Linked Place",
  initialLatitude: "Initial latitude",
  initialLongitude: "Initial longitude",
  initialZoom: "Initial zoom",
  minLatitude: "Bounds",
  maxLatitude: "Max latitude",
  minLongitude: "Min longitude",
  maxLongitude: "Max longitude",
  hiddenCategoryIds: "Visibility",
};

/** The editable state from the form, for a DRAFT save and a working copy alike. */
function input(): Omit<UpdateMapInput, "version"> {
  return {
    internalName: form.internalName.trim(),
    placeId: form.placeId || null,
    initialLatitude: Number(form.lat),
    initialLongitude: Number(form.lng),
    initialZoom: Number(form.zoom),
    minLatitude: num(form.minLat),
    minLongitude: num(form.minLng),
    maxLatitude: num(form.maxLat),
    maxLongitude: num(form.maxLng),
    showPois: form.showPois,
    showRoutes: form.showRoutes,
    hiddenCategoryIds: [...form.hiddenCategoryIds],
    visitorFilter: form.visitorFilter,
    placements: form.placements.map((p) => ({ resourceType: p.resourceType, resourceId: p.resourceId, latitude: Number(p.lat), longitude: Number(p.lng) })),
  };
}

const editor = useResourceEditor<GeoMap>({
  kind: "map",
  companion: true,
  source: () => props.mapId,
  languages,
  defaultLanguage,
  async load() {
    const [map, allPois, allPlaces, allRoutes, allCategories] = await Promise.all([
      fetchMap(projectId.value, props.mapId),
      listPois(projectId.value),
      listPlaces(projectId.value),
      listRoutes(projectId.value),
      listCategories(projectId.value),
    ]);
    pois.value = allPois;
    places.value = allPlaces;
    routes.value = allRoutes;
    categories.value = allCategories;
    return map;
  },
  save: (map, version) => updateMap(projectId.value, map.id, { version, ...input() }),
  workingCopy: {
    kind: "maps",
    projectId: () => projectId.value,
    payload: () => mapWorkingCopyPayload(projectId.value, input()),
    fromResponse: mapFromResponse,
  },
  changeStatus: (map, target, version) => changeMapStatus(projectId.value, map.id, target, version),
  loadReferences: (map) => fetchMapReferences(projectId.value, map.id),
  resetForm(map) {
    form.internalName = map.internalName;
    form.placeId = map.placeId ?? "";
    form.lat = str(map.initialLatitude);
    form.lng = str(map.initialLongitude);
    form.zoom = str(map.initialZoom);
    form.minLat = str(map.minLatitude);
    form.minLng = str(map.minLongitude);
    form.maxLat = str(map.maxLatitude);
    form.maxLng = str(map.maxLongitude);
    form.showPois = map.showPois;
    form.showRoutes = map.showRoutes;
    form.hiddenCategoryIds = [...map.hiddenCategoryIds];
    form.visitorFilter = map.visitorFilter;
    form.placements = map.placements.map((p) => ({
      key: `${p.resourceType}:${p.resourceId}`,
      resourceType: p.resourceType,
      resourceId: p.resourceId,
      lat: str(p.latitude),
      lng: str(p.longitude),
    }));
  },
  ensureLanguageRows: () => {},
  formState: () => form,
  validate() {
    const found: Record<string, string> = {};
    if (!form.internalName.trim()) found.internalName = "Enter a name.";
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    const zoom = Number(form.zoom);
    if (!form.lat.trim() || Number.isNaN(lat) || Math.abs(lat) > 90) found.initialLatitude = "A number between -90 and 90.";
    if (!form.lng.trim() || Number.isNaN(lng) || Math.abs(lng) > 180) found.initialLongitude = "A number between -180 and 180.";
    if (!form.zoom.trim() || Number.isNaN(zoom) || zoom < 0 || zoom > 22) found.initialZoom = "A zoom between 0 and 22.";
    const bounds = [form.minLat, form.minLng, form.maxLat, form.maxLng];
    const set = bounds.filter((b) => b.trim()).length;
    if (set !== 0 && set !== 4) found.minLatitude = "Set all four bounds, or none.";
    if (set === 4 && bounds.some((b) => Number.isNaN(Number(b)))) found.minLatitude = "The bounds must be numbers.";
    form.placements.forEach((p, i) => {
      const plat = Number(p.lat);
      const plng = Number(p.lng);
      if (!p.lat.trim() || Number.isNaN(plat) || Math.abs(plat) > 90) found[`placements[${i}].latitude`] = "Latitude between -90 and 90.";
      if (!p.lng.trim() || Number.isNaN(plng) || Math.abs(plng) > 180) found[`placements[${i}].longitude`] = "Longitude between -180 and 180.";
    });
    return found;
  },
  describePath(path) {
    const placement = /^placements\[(\d+)\]/.exec(path);
    if (placement) {
      const p = form.placements[Number(placement[1])];
      return p ? `Map: ${title(p.resourceType, p.resourceId)}` : `Map: placement ${Number(placement[1]) + 1}`;
    }
    return `Map: ${FIELD_NAMES[path] ?? path}`;
  },
});
onMounted(() => emit("editor", editor as ResourceEditor<GeoMap>));
onBeforeUnmount(() => emit("editor", null));

const readonly = computed(() => !editor.editable);

// Resources ---------------------------------------------------------------------------------------------

const poiById = computed(() => new Map(pois.value.map((p) => [p.id, p])));
const placeById = computed(() => new Map(places.value.map((p) => [p.id, p])));

function title(type: PlaceableType, id: string): string {
  if (type === "POI") {
    const poi = poiById.value.get(id);
    return poi ? poiTitle(poi, defaultLanguage.value) : "Unavailable point of interest";
  }
  const place = placeById.value.get(id);
  return place ? placeTitle(place, null, defaultLanguage.value) : "Unavailable place";
}

const kindLabel = (type: PlaceableType) => (type === "POI" ? "Point of interest" : "Area");

const unplaced = computed(() => {
  const placed = new Set(form.placements.map((p) => p.key));
  const all = [
    ...pois.value.filter((p) => p.status !== "ARCHIVED").map((p) => ({ type: "POI" as const, id: p.id, lat: p.latitude, lng: p.longitude, own: !!p.placeId && ownAreas.value.has(p.placeId) })),
    ...places.value
      .filter((p) => p.status !== "ARCHIVED" && p.id !== props.areaId)
      .map((p) => ({ type: "PLACE" as const, id: p.id, lat: p.latitude, lng: p.longitude, own: ownAreas.value.has(p.id) })),
  ].filter((r) => !placed.has(`${r.type}:${r.id}`));
  return { own: all.filter((r) => r.own), others: all.filter((r) => !r.own) };
});
/** This area and the areas inside it, for "in this area" first. */
const ownAreas = computed(() => {
  const ids = new Set([props.areaId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of places.value) if (p.parentPlaceId && ids.has(p.parentPlaceId) && !ids.has(p.id)) (ids.add(p.id), (grew = true));
  }
  return ids;
});

/** Puts the item at its own coordinates, or at the centre of the initial view. */
function place(type: PlaceableType, id: string, lat: number | null, lng: number | null) {
  form.placements.push({
    key: `${type}:${id}`,
    resourceType: type,
    resourceId: id,
    lat: lat !== null ? String(lat) : form.lat,
    lng: lng !== null ? String(lng) : form.lng,
  });
  showToast(
    "Placed on the map",
    lat !== null ? `${title(type, id)} sits at its own coordinates.` : `${title(type, id)} sits at the initial view; drag it or type exact coordinates.`,
  );
}

function onMarkerMove(key: string, lat: number, lng: number) {
  const p = form.placements.find((x) => x.key === key);
  if (!p || readonly.value) return;
  p.lat = String(lat);
  p.lng = String(lng);
}

// Visibility (mockup "Visibility" and "Visitors can filter") ---------------------------------------------

const hidden = computed(() => new Set(form.hiddenCategoryIds));

/** Whether the map's visibility settings show the item; Places always show. */
const shownBySettings = (type: PlaceableType | "ROUTE", id: string) =>
  isShown(mapSettings.value, { pois: pois.value, routes: routes.value, categories: categories.value, defaultLanguage: null, title: () => "" }, type, id);

function toggleCategory(id: string) {
  if (readonly.value) return;
  form.hiddenCategoryIds = hidden.value.has(id) ? form.hiddenCategoryIds.filter((x) => x !== id) : [...form.hiddenCategoryIds, id];
}

const groups = computed(() =>
  (["POI", "ROUTE"] as CategoryScope[]).map((scope) => {
    const items = scope === "POI" ? pois.value.filter((p) => p.status !== "ARCHIVED") : routes.value.filter((r) => r.status !== "ARCHIVED");
    const on = scope === "POI" ? form.showPois : form.showRoutes;
    const tree = categoryTree(categories.value, scope);
    return {
      scope,
      name: scope === "POI" ? "Points of Interest" : "Routes",
      on,
      stateLabel: on ? `${items.length} shown` : "hidden",
      cats: tree.map(({ category, depth }) => {
        const ids = [category.id, ...tree.filter((t) => t.category.parentCategoryId === category.id).map((t) => t.category.id)];
        return {
          category,
          depth,
          on: !hidden.value.has(category.id),
          muted: !!category.parentCategoryId && hidden.value.has(category.parentCategoryId),
          count: items.filter((r) => r.categoryId && ids.includes(r.categoryId)).length,
        };
      }),
    };
  }),
);

function toggleGroup(scope: CategoryScope) {
  if (readonly.value) return;
  if (scope === "POI") form.showPois = !form.showPois;
  else form.showRoutes = !form.showRoutes;
}

const mapSettings = computed(() => ({ showPois: form.showPois, showRoutes: form.showRoutes, hiddenCategoryIds: form.hiddenCategoryIds }));
const filterCategories = computed(() => visitorFilterCategories(mapSettings.value, categories.value, defaultLanguage.value));

// Canvas -------------------------------------------------------------------------------------------------

const editingBounds = ref(false);

const view = computed(() => ({ lat: Number(form.lat) || 0, lng: Number(form.lng) || 0, zoom: Number(form.zoom) || 2 }));
const bounds = computed<Bounds | null>(() => {
  const values = [form.minLat, form.minLng, form.maxLat, form.maxLng].map(Number);
  if ([form.minLat, form.minLng, form.maxLat, form.maxLng].some((v) => !v.trim()) || values.some(Number.isNaN)) return null;
  return [
    [values[0], values[1]],
    [values[2], values[3]],
  ];
});

/** The placed points of interest and places, then the routes the visibility shows, as the visitor map lists them. */
const mapItems = computed(() =>
  visitorMapItems(
    form.placements.map((p) => ({ resourceType: p.resourceType, resourceId: p.resourceId, lat: Number(p.lat), lng: Number(p.lng) })),
    mapSettings.value,
    {
      pois: pois.value,
      routes: routes.value,
      categories: categories.value,
      defaultLanguage: defaultLanguage.value,
      title: (type, id) => (type === "ROUTE" ? routeTitleOf(id) : title(type, id)),
      areaPlaceIds: ownAreas.value,
    },
    { withHidden: true, draggable: !readonly.value },
  ),
);
function routeTitleOf(id: string): string {
  const route = routes.value.find((r) => r.id === id);
  return route ? routeTitle(route, defaultLanguage.value) : "Unavailable route";
}

/** "View details" opens the Resource's own editor. */
function openDetails(item: VisitorMapItem) {
  const [type, id] = item.key.split(":");
  const to = referenceLink(projectId.value, { resourceType: type, resourceId: id, title: item.title, status: "DRAFT" });
  if (to) void router.push(to);
}

function onBoundsChange(b: Bounds) {
  if (readonly.value) return;
  form.minLat = String(b[0][0]);
  form.minLng = String(b[0][1]);
  form.maxLat = String(b[1][0]);
  form.maxLng = String(b[1][1]);
}

function toggleBounds() {
  if (editingBounds.value && bounds.value) {
    // Done: the initial view changes only as far as the new bounds require. Its centre must lie inside
    // them (the backend rejects it otherwise), and visitors cannot zoom out past the bounds anyway.
    // Re-framing every time zoomed the editor out after each adjustment.
    const [[s, w], [n, e]] = bounds.value;
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < s || lat > n || lng < w || lng > e) {
      form.lat = ((s + n) / 2).toFixed(6);
      form.lng = ((w + e) / 2).toFixed(6);
    }
    const fit = canvas.value?.zoomFor(bounds.value);
    const zoom = Number(form.zoom);
    if (fit !== undefined && (Number.isNaN(zoom) || zoom < fit)) form.zoom = String(fit);
  }
  editingBounds.value = !editingBounds.value;
}

/*
 * Pan and zoom set the initial view (`12` §3 Maps): a move the author makes (drag, wheel, keys, the zoom buttons)
 * becomes the view visitors open the map at. The map's own moves, such as fitting the bounds on load, are not the
 * author's and change nothing. The fields under "Initial view" stay, so the view can also be typed (`14` lines
 * 184-185).
 */
let lastGesture = 0;
const gesture = () => (lastGesture = Date.now());

function onViewChange(current: { lat: number; lng: number; zoom: number }) {
  if (readonly.value || editingBounds.value || Date.now() - lastGesture > 1500) return;
  form.lat = String(current.lat);
  form.lng = String(current.lng);
  form.zoom = String(current.zoom);
}

function errorAt(index: number): string | undefined {
  const prefix = `placements[${index}]`;
  const messages = Object.entries(editor.errors).filter(([p]) => p.startsWith(prefix)).map(([, m]) => m);
  return messages.length ? messages.join(" ") : undefined;
}

function box(on: boolean) {
  return on ? "border-primary bg-primary text-white" : "border-gray-300 bg-white text-transparent";
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p v-if="editor.loading" class="text-xs text-muted-foreground" role="status">Loading the map…</p>
    <p v-else-if="editor.loadError" role="alert" class="text-xs font-semibold text-destructive">
      The map could not be loaded. {{ editor.loadError.message }}
      <button type="button" class="ml-1 font-bold text-primary underline" @click="editor.load()">Try again</button>
    </p>
    <template v-else-if="editor.resource">
      <div v-if="editor.pendingDraft" role="status" class="flex flex-wrap items-center gap-2 rounded-md bg-[rgba(76,29,139,0.06)] px-3 py-2 text-xs">
        <span class="flex-1">Unsaved map changes from {{ new Date(editor.pendingDraft.savedAt).toLocaleString() }} are kept in this browser.</span>
        <button type="button" class="font-bold text-primary" :disabled="!editor.editable" @click="editor.restoreDraft()">Restore</button>
        <button type="button" class="font-bold text-destructive" @click="editor.discardDraft()">Discard</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <StatusChip :status="editor.resource.status" />
        <StatusChip v-if="editor.workingCopy" status="PENDING" label="Pending changes" />
        <span class="text-xs text-muted-foreground">{{ editor.resource.area ? `Area: ${editor.resource.area}` : "" }}</span>
      </div>
      <div class="text-sm">
        <VisitorMap
          v-if="editor.resource"
          ref="canvas"
          :name="form.internalName || 'Map'"
          :items="mapItems"
          :view="view"
          :bounds="bounds"
          :edit-bounds="editingBounds"
          :filter-enabled="form.visitorFilter"
          :categories="filterCategories"
          map-height="28em"
          @details="openDetails"
          @select="lastGesture = 0"
          @gesture="gesture"
          @bounds-change="onBoundsChange"
          @marker-move="onMarkerMove"
          @view-change="onViewChange"
        >
          <template #tools>
            <div class="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2">
              <span class="text-xs font-semibold text-gray-700">Zoom {{ form.zoom }}</span>
              <span class="flex-1 text-xs text-muted-foreground">
                {{
                  editingBounds
                    ? "Editing bounds · drag the corners or the centre handle"
                    : readonly
                      ? "Visitor view · the map is limited to the bounds"
                      : "Visitor view · visitors open the map where you pan and zoom it; drag a pin to move it"
                }}
              </span>
              <button type="button" class="map-tool" :class="{ 'is-on': editingBounds }" :disabled="readonly" @click="toggleBounds">
                {{ editingBounds ? "Done" : "Edit bounds" }}
              </button>
            </div>
          </template>
        </VisitorMap>
      </div>

      <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18.75rem),1fr))] gap-4">
        <section class="overflow-hidden rounded-lg border">
          <div class="border-b px-4 py-3">
            <h3 class="text-2xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">On the map ({{ form.placements.length }})</h3>
          </div>
          <ol>
            <li v-for="(p, index) in form.placements" :key="p.key" class="border-b border-gray-100 px-4 py-2.5 last:border-b-0">
              <div class="flex items-center gap-2">
                <span class="h-2.5 w-2.5 flex-none rounded-full" :class="p.resourceType === 'POI' ? 'bg-primary' : 'border-2 border-primary bg-white'" aria-hidden="true"></span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-bold">{{ title(p.resourceType, p.resourceId) }}</span>
                  <span class="block text-2xs text-muted-foreground">
                    {{ kindLabel(p.resourceType) }}<template v-if="!shownBySettings(p.resourceType, p.resourceId)"> · ⊘ hidden from visitors</template>
                  </span>
                </span>
                <button v-if="!readonly" type="button" class="text-2xs font-bold text-destructive" @click="form.placements.splice(index, 1)">Remove from map</button>
              </div>
              <div class="mt-1.5 flex gap-2 pl-[1.125rem]">
                <label class="flex flex-1 flex-col gap-1 text-2xs font-bold text-muted-foreground">
                  Latitude
                  <input v-model="p.lat" :readonly="readonly" :aria-label="`Latitude of ${title(p.resourceType, p.resourceId)}`" inputmode="decimal" class="field-input compact" />
                </label>
                <label class="flex flex-1 flex-col gap-1 text-2xs font-bold text-muted-foreground">
                  Longitude
                  <input v-model="p.lng" :readonly="readonly" :aria-label="`Longitude of ${title(p.resourceType, p.resourceId)}`" inputmode="decimal" class="field-input compact" />
                </label>
              </div>
              <p v-if="errorAt(index)" class="mt-1 pl-[1.125rem] text-xs font-semibold text-destructive">⚠ {{ errorAt(index) }}</p>
            </li>
          </ol>
          <p v-if="!form.placements.length" class="px-4 py-3 text-xs text-muted-foreground">Nothing on the map yet. Place items from the list beside.</p>
        </section>

        <section class="overflow-hidden rounded-lg border">
          <div class="border-b px-4 py-3">
            <h3 class="text-2xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">In {{ areaLabel }}, not on the map ({{ unplaced.own.length }})</h3>
          </div>
          <ul class="max-h-[26.25rem] overflow-y-auto">
            <li v-for="u in unplaced.own" :key="`${u.type}:${u.id}`" class="flex items-center gap-2 border-b border-gray-100 px-4 py-2.5 last:border-b-0">
              <span class="min-w-0 flex-1">
                <span class="block truncate text-xs font-bold">{{ title(u.type, u.id) }}</span>
                <span class="block text-2xs text-muted-foreground">{{ kindLabel(u.type) }}{{ u.lat !== null ? " · has coordinates" : "" }}</span>
              </span>
              <button v-if="!readonly" type="button" class="text-2xs font-bold uppercase tracking-[0.06em] text-primary" @click="place(u.type, u.id, u.lat, u.lng)">Place</button>
            </li>
          </ul>
          <p v-if="!unplaced.own.length" class="px-4 py-3 text-xs text-muted-foreground">Everything in this area is on the map.</p>
          <details v-if="unplaced.others.length" class="border-t">
            <summary class="cursor-pointer px-4 py-2 text-xs font-bold text-primary">Elsewhere in the project ({{ unplaced.others.length }})</summary>
            <ul class="max-h-[16rem] overflow-y-auto">
              <li v-for="u in unplaced.others" :key="`o-${u.type}:${u.id}`" class="flex items-center gap-2 border-t border-gray-100 px-4 py-2">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-bold">{{ title(u.type, u.id) }}</span>
                  <span class="block text-2xs text-muted-foreground">{{ kindLabel(u.type) }}{{ u.lat !== null ? " · has coordinates" : "" }}</span>
                </span>
                <button v-if="!readonly" type="button" class="text-2xs font-bold uppercase tracking-[0.06em] text-primary" @click="place(u.type, u.id, u.lat, u.lng)">Place</button>
              </li>
            </ul>
          </details>
        </section>
      </div>


      <details class="rounded-lg border">
        <summary class="cursor-pointer px-4 py-2.5 text-xs font-bold text-primary">Map settings: visibility, visitor filter, initial view, bounds</summary>
        <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3 border-t p-3">
          <section class="overflow-hidden rounded-lg border">
            <div class="border-b px-3.5 py-2.5">
              <span class="text-2xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">Visibility</span>
            </div>
            <div class="flex flex-col gap-3 px-3.5 py-3">
              <div v-for="g in groups" :key="g.scope">
                <button type="button" class="flex w-full items-center gap-2 text-left" :disabled="readonly" :aria-pressed="g.on" @click="toggleGroup(g.scope)">
                  <span class="flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded border-[1.5px] text-2xs" :class="box(g.on)">✓</span>
                  <span class="flex-1 text-xs font-bold">{{ g.name }}</span>
                  <span class="text-2xs text-muted-foreground">{{ g.stateLabel }}</span>
                </button>
                <div class="mt-1.5 flex flex-col gap-1 pl-6" :style="{ opacity: g.on ? 1 : 0.45 }">
                  <span class="text-2xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">By category</span>
                  <button
                    v-for="c in g.cats"
                    :key="c.category.id"
                    type="button"
                    class="flex items-center gap-1.5 text-left text-xs"
                    :style="{ paddingLeft: `${c.depth * 1.125}rem`, opacity: c.muted ? 0.45 : 1 }"
                    :disabled="readonly"
                    :aria-pressed="c.on"
                    @click="toggleCategory(c.category.id)"
                  >
                    <span class="flex h-4 w-4 flex-none items-center justify-center rounded border-[1.5px] text-2xs" :class="box(c.on)">✓</span>
                    <CategoryIcon :category="c.category" :size="13" />
                    <span class="flex-1 truncate">{{ c.category.translations[defaultLanguage ?? '']?.name || c.category.code }}</span>
                    <span class="text-2xs text-muted-foreground">{{ c.count }}</span>
                  </button>
                  <span v-if="!g.cats.length" class="text-xs text-muted-foreground">No categories yet</span>
                </div>
              </div>
              <span class="text-xs text-muted-foreground">Visitors see what is switched on here. Places always show.</span>
            </div>
          </section>

          <section class="overflow-hidden rounded-lg border">
            <div class="border-b px-3.5 py-2.5">
              <span class="text-2xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">Visitor filter</span>
            </div>
            <div class="flex flex-col gap-2 px-3.5 py-3">
              <button type="button" class="flex items-center gap-2 text-left" :disabled="readonly" :aria-pressed="form.visitorFilter" @click="form.visitorFilter = !form.visitorFilter">
                <span class="flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded border-[1.5px] text-2xs" :class="box(form.visitorFilter)">✓</span>
                <span class="text-xs font-bold">Visitors can filter</span>
              </button>
              <span class="text-xs text-muted-foreground">A filter bar on the map lets visitors narrow what is switched on here, by type and category.</span>
            </div>
          </section>


          <section class="overflow-hidden rounded-lg border">
            <div class="border-b px-3.5 py-2.5">
              <span class="text-2xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">Initial view</span>
            </div>
            <div class="grid grid-cols-3 gap-2 px-3.5 py-3">
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Latitude
                <input
                  v-model="form.lat"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('initialLatitude') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('initialLatitude') ? 'err-m-lat' : undefined"
                  :class="{ invalid: editor.fieldError('initialLatitude') }"
                />
                <span v-if="editor.fieldError('initialLatitude')" id="err-m-lat" class="font-semibold text-destructive">⚠ {{ editor.fieldError("initialLatitude") }}</span>
              </label>
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Longitude
                <input
                  v-model="form.lng"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('initialLongitude') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('initialLongitude') ? 'err-m-lng' : undefined"
                  :class="{ invalid: editor.fieldError('initialLongitude') }"
                />
                <span v-if="editor.fieldError('initialLongitude')" id="err-m-lng" class="font-semibold text-destructive">⚠ {{ editor.fieldError("initialLongitude") }}</span>
              </label>
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Zoom
                <input
                  v-model="form.zoom"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('initialZoom') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('initialZoom') ? 'err-m-zoom' : undefined"
                  :class="{ invalid: editor.fieldError('initialZoom') }"
                />
                <span v-if="editor.fieldError('initialZoom')" id="err-m-zoom" class="font-semibold text-destructive">⚠ {{ editor.fieldError("initialZoom") }}</span>
              </label>
            </div>
          </section>

          <section class="overflow-hidden rounded-lg border">
            <div class="border-b px-3.5 py-2.5">
              <span class="text-2xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">Bounds</span>
            </div>
            <div class="grid grid-cols-2 gap-2 px-3.5 py-3">
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Min latitude
                <input
                  v-model="form.minLat"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('minLatitude') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('minLatitude') ? 'err-m-minLatitude' : undefined"
                  :class="{ invalid: editor.fieldError('minLatitude') }"
                />
                <span v-if="editor.fieldError('minLatitude')" id="err-m-minLatitude" class="font-semibold text-destructive">⚠ {{ editor.fieldError("minLatitude") }}</span>
              </label>
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Max latitude
                <input
                  v-model="form.maxLat"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('maxLatitude') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('maxLatitude') ? 'err-m-maxLatitude' : undefined"
                  :class="{ invalid: editor.fieldError('maxLatitude') }"
                />
                <span v-if="editor.fieldError('maxLatitude')" id="err-m-maxLatitude" class="font-semibold text-destructive">⚠ {{ editor.fieldError("maxLatitude") }}</span>
              </label>
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Min longitude
                <input
                  v-model="form.minLng"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('minLongitude') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('minLongitude') ? 'err-m-minLongitude' : undefined"
                  :class="{ invalid: editor.fieldError('minLongitude') }"
                />
                <span v-if="editor.fieldError('minLongitude')" id="err-m-minLongitude" class="font-semibold text-destructive">⚠ {{ editor.fieldError("minLongitude") }}</span>
              </label>
              <label class="flex flex-col gap-1 text-2xs font-bold text-muted-foreground">
                Max longitude
                <input
                  v-model="form.maxLng"
                  :readonly="readonly"
                  class="field-input compact"
                  :aria-invalid="editor.fieldError('maxLongitude') ? 'true' : undefined"
                  :aria-describedby="editor.fieldError('maxLongitude') ? 'err-m-maxLongitude' : undefined"
                  :class="{ invalid: editor.fieldError('maxLongitude') }"
                />
                <span v-if="editor.fieldError('maxLongitude')" id="err-m-maxLongitude" class="font-semibold text-destructive">⚠ {{ editor.fieldError("maxLongitude") }}</span>
              </label>
              <span class="col-span-2 text-xs text-muted-foreground">Use “Edit bounds” on the map, or type values. Visitors see only this area.</span>
            </div>
          </section>

        </div>
      </details>
    </template>
  </div>
</template>

<style scoped>
.compact {
  padding: 0.375rem 0.5rem;
  font-size: 0.75rem;
}
/* The map's pill buttons (D-088). */
.map-tool {
  border-radius: 999px;
  background: #fff;
  padding: 0.5rem 1rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #111827;
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.12);
}
.map-tool:hover:not(:disabled) {
  background: #f7f7f5;
}
.map-tool.is-on,
.map-tool.is-on:hover:not(:disabled) {
  background: #111827;
  color: #fff;
}
.map-tool:disabled {
  opacity: 0.5;
}
</style>
