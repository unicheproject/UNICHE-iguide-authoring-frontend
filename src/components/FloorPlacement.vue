<script setup lang="ts">
/**
 * Where an indoor point of interest is (D-104): the floor plans of its indoor Place as tabs, lowest floor first, and
 * the chosen plan with this point as a filled pin and the others on it as hollow dots. A click on the plan puts the
 * point there, on that floor, and saves at once on the floor plan (an ACTIVE plan keeps it as a pending change until
 * the plan's changes are applied). From the keyboard, "Place in the middle" puts it on the plan and the arrow keys
 * move the focused pin, saved a moment after the last key. "Remove from this floor" takes it off.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import type { Asset } from "@/platform/assets";
import { ApiError } from "@/platform/api";
import { currentPositions, setPlanSpot, type FloorPlan, type FloorPlanPosition } from "@/platform/floorPlans";
import type { PlaceableType } from "@/platform/maps";

const props = defineProps<{
  projectId: string;
  /** The plans of the point's indoor Place, not archived. */
  plans: FloorPlan[];
  assets: Asset[];
  resourceType: PlaceableType;
  resourceId: string;
  /** A placed item's name, for the hollow dots of the others. */
  titleOf: (type: PlaceableType, id: string) => string;
  /** The indoor Place, named in the notes. */
  placeLabel: string;
  disabled?: boolean;
}>();
const emit = defineEmits<{ changed: [] }>();

const ordered = computed(() => [...props.plans].sort((a, b) => a.sortOrder - b.sortOrder));
const positions = ref<Record<string, FloorPlanPosition[]>>({});
const loadError = ref<ApiError | null>(null);
const selectedId = ref<string | null>(null);

const isMe = (p: FloorPlanPosition) => p.resourceType === props.resourceType && p.resourceId === props.resourceId;
const floorsWithMe = computed(() => ordered.value.filter((plan) => (positions.value[plan.id] ?? []).some(isMe)));

async function load() {
  loadError.value = null;
  try {
    const entries = await Promise.all(ordered.value.map(async (plan) => [plan.id, await currentPositions(props.projectId, plan)] as const));
    positions.value = Object.fromEntries(entries);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e;
  }
  // Open on the floor the point is on, else the lowest one.
  if (!selectedId.value || !ordered.value.some((p) => p.id === selectedId.value)) {
    selectedId.value = floorsWithMe.value[0]?.id ?? ordered.value[0]?.id ?? null;
  }
}
watch(() => props.plans.map((p) => `${p.id}:${p.version}:${p.hasWorkingCopy}`).join(","), load, { immediate: true });

const plan = computed(() => ordered.value.find((p) => p.id === selectedId.value) ?? null);
const image = computed(() => (plan.value ? (props.assets.find((a) => a.id === plan.value!.assetId) ?? null) : null));
const onPlan = computed(() => (plan.value ? (positions.value[plan.value.id] ?? []) : []));
const mine = computed(() => onPlan.value.find(isMe) ?? null);
const others = computed(() => onPlan.value.filter((p) => !isMe(p)));

/** Where the pin shows while a keyboard move waits to be saved. */
const draft = ref<{ x: number; y: number } | null>(null);
const shown = computed(() => draft.value ?? (mine.value ? { x: mine.value.x, y: mine.value.y } : null));

const saving = ref(false);
const saveError = ref<ApiError | null>(null);
const status = ref("");

async function save(spot: { x: number; y: number } | null) {
  if (!plan.value || props.disabled) return;
  const target = plan.value;
  saving.value = true;
  saveError.value = null;
  try {
    await setPlanSpot(props.projectId, target, { resourceType: props.resourceType, resourceId: props.resourceId }, spot);
    // Optimistic: the plan's positions as they now read.
    const rest = (positions.value[target.id] ?? []).filter((p) => !isMe(p));
    positions.value = {
      ...positions.value,
      [target.id]: spot ? [...rest, { resourceType: props.resourceType, resourceId: props.resourceId, x: spot.x, y: spot.y, rotation: mine.value?.rotation ?? null }] : rest,
    };
    draft.value = null;
    status.value = spot
      ? target.status === "ACTIVE"
        ? `Placed on ${target.internalName}. Visitors see it there once the floor plan's pending changes are applied.`
        : `Placed on ${target.internalName}.`
      : `Removed from ${target.internalName}.`;
    emit("changed");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    saveError.value = e;
    draft.value = null;
  } finally {
    saving.value = false;
  }
}

const plane = ref<HTMLElement | null>(null);
const round = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
function onClick(event: MouseEvent) {
  if (props.disabled || saving.value || !plane.value || (event.target as HTMLElement).closest("button")) return;
  const r = plane.value.getBoundingClientRect();
  void save({ x: round((event.clientX - r.left) / r.width), y: round((event.clientY - r.top) / r.height) });
}

// Arrow keys move the focused pin by one percent (five with Shift); the spot saves after a short pause.
let timer: ReturnType<typeof setTimeout> | null = null;
function onKey(event: KeyboardEvent) {
  if (props.disabled || !shown.value) return;
  const step = event.shiftKey ? 0.05 : 0.01;
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  draft.value = { x: round(shown.value.x + move[0]), y: round(shown.value.y + move[1]) };
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void save(draft.value), 700);
}
onBeforeUnmount(() => timer && clearTimeout(timer));

const pct = (n: number) => `${n * 100}%`;
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2.5">
    <div v-if="!ordered.length" class="rounded-lg border border-dashed bg-muted/50 px-4 py-6 text-center text-xs text-muted-foreground">
      {{ placeLabel }} has no floor plan yet. Link or create one in the Place's setup, then place this point on it here.
    </div>
    <template v-else>
      <div v-if="ordered.length > 1" class="flex flex-wrap gap-1.5" role="group" aria-label="Floor">
        <button
          v-for="p in ordered"
          :key="p.id"
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-semibold"
          :class="p.id === selectedId ? 'border-primary bg-primary text-white' : 'bg-white text-gray-700 hover:border-primary'"
          :aria-pressed="p.id === selectedId"
          @click="selectedId = p.id; draft = null"
        >
          {{ p.internalName }}<span v-if="floorsWithMe.some((f) => f.id === p.id)" class="ml-1" aria-label="(this point is on it)">●</span>
        </button>
      </div>

      <p v-if="loadError" role="alert" class="text-xs font-semibold text-destructive">
        The floor plan's positions could not be loaded. {{ loadError.message }}
      </p>

      <div
        v-if="plan && image"
        ref="plane"
        class="relative w-full select-none overflow-hidden rounded-lg border bg-muted"
        :class="disabled ? '' : 'cursor-crosshair'"
        @click="onClick"
      >
        <img :src="image.url" :alt="`Floor plan ${plan.internalName}`" class="block w-full" draggable="false" />
        <span
          v-for="o in others"
          :key="`${o.resourceType}:${o.resourceId}`"
          class="pointer-events-auto absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-white/90"
          :style="{ left: pct(o.x), top: pct(o.y) }"
          :title="titleOf(o.resourceType, o.resourceId)"
          aria-hidden="true"
        />
        <button
          v-if="shown"
          type="button"
          class="absolute flex h-[1.75rem] w-[1.75rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary text-white shadow-[0_2px_8px_rgba(0,0,0,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          :style="{ left: pct(shown.x), top: pct(shown.y) }"
          :aria-label="`This point on ${plan.internalName}: arrow keys move it`"
          :disabled="disabled"
          @keydown="onKey"
        >
          <span class="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
        </button>
      </div>
      <p v-else-if="plan" class="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
        The image of {{ plan.internalName }} is not available.
      </p>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        <span class="text-muted-foreground">
          <template v-if="saving">Saving…</template>
          <template v-else-if="!shown">Click on the plan where this point is.</template>
          <template v-else>Click elsewhere on the plan to move it.</template>
        </span>
        <button v-if="!disabled && plan && !shown" type="button" class="font-bold text-primary" :disabled="saving" @click="save({ x: 0.5, y: 0.5 })">
          Place in the middle
        </button>
        <button v-if="!disabled && mine" type="button" class="font-bold text-destructive" :disabled="saving" @click="save(null)">
          Remove from this floor
        </button>
        <RouterLink
          v-if="plan"
          :to="{ name: 'floor-plan-editor', params: { projectId, planId: plan.id } }"
          class="ml-auto font-bold text-primary no-underline hover:opacity-75"
        >
          Open floor plan
        </RouterLink>
      </div>
      <p v-if="saveError" role="alert" class="text-xs font-semibold text-destructive">
        Not saved: {{ saveError.platformUnavailable ? "the UNICHE platform is not reachable." : saveError.message }}
        <span v-if="saveError.requestId" class="font-mono font-normal text-muted-foreground"> (request id {{ saveError.requestId }})</span>
      </p>
      <p class="text-xs text-muted-foreground" aria-live="polite">{{ saveError ? "" : status }}</p>
    </template>
  </div>
</template>
