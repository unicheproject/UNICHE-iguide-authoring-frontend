<script setup lang="ts">
/**
 * A Route's stops in the stand-in visitor app (D-095, D-101), in two modes:
 * - overview, after the owner's route screen: a map card of the stops as numbered pins joined in order, with "Open map"
 *   to enlarge it; then "Stops", one row each (thumbnail with its number, title, the Route's note or start / finish);
 *   the screen's "Start the route" (`ResourceContent`) starts the walk at the first stop;
 * - walk (`walking` is a stop index): one stop at a time, its pin enlarged on the map, its image, title, note and
 *   full text, "View details" and "Directions", with Previous / Next pinned to the bottom and Close to return.
 * Picking a row, or a pin in the overview, starts the walk at that stop. An indoor Route has no geographic map.
 */
import { computed, ref } from "vue";
import { ArrowLeft, ArrowRight, ChevronRight, Navigation, X } from "lucide-vue-next";
import GeoMapCanvas, { type Bounds, type CanvasMarker, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import type { PreviewRouteStop, PreviewTarget } from "@/workspace/preview";
import { previewStrings } from "./strings";

const props = defineProps<{
  stops: PreviewRouteStop[];
  loop: boolean;
  indoor: boolean;
  wide: boolean;
  navigable: boolean;
  languageCode: string | null;
  /** The note shown under a text that falls back to the default language. */
  missingNote: string;
  /** The stop being walked, or null for the overview. */
  walking: number | null;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; "update:walking": [index: number | null] }>();

const t = computed(() => previewStrings(props.languageCode));

const placed = computed(() =>
  props.stops.filter((s): s is PreviewRouteStop & { lat: number; lng: number } => s.lat !== null && s.lng !== null),
);
const showMap = computed(() => !props.indoor && placed.value.length > 0);
const mapOpen = ref(false);

const markers = computed<CanvasMarker[]>(() =>
  placed.value.map((s) => ({
    key: String(s.number),
    lat: s.lat,
    lng: s.lng,
    label: String(s.number),
    title: `${s.number}. ${s.title}`,
    kind: "stop" as const,
    showLabel: false,
    selected: props.walking !== null && s.number === props.walking + 1,
    clickable: true,
  })),
);
const lines = computed<LatLng[][]>(() => {
  const path: LatLng[] = placed.value.map((s) => [s.lat, s.lng]);
  if (props.loop && path.length > 2) path.push(path[0]);
  return path.length > 1 ? [path] : [];
});
/** The stops' extent, at least a few streets wide so a single stop is not shown at street-corner zoom. */
const frame = computed<Bounds | null>(() => {
  if (!placed.value.length) return null;
  const lats = placed.value.map((s) => s.lat);
  const lngs = placed.value.map((s) => s.lng);
  const pad = (min: number, max: number): [number, number] => {
    const extra = Math.max(0, 0.004 - (max - min)) / 2;
    return [min - extra, max + extra];
  };
  const [s, n] = pad(Math.min(...lats), Math.max(...lats));
  const [w, e] = pad(Math.min(...lngs), Math.max(...lngs));
  return [[s, w], [n, e]];
});
const view = computed(() => {
  const first = placed.value[0];
  return first ? { lat: first.lat, lng: first.lng, zoom: 13 } : { lat: 0, lng: 0, zoom: 2 };
});
const mapHeight = computed(() => (mapOpen.value ? (props.wide ? "30em" : "24em") : props.wide ? "18em" : "12em"));

const walk = (index: number | null) => emit("update:walking", index);
const stop = computed(() => (props.walking === null ? null : (props.stops[props.walking] ?? null)));
const last = computed(() => props.stops.length - 1);

/** The line under a row's title: the Route's note for the stop, else where the route starts or ends. */
const rowNote = (s: PreviewRouteStop, i: number) => s.note ?? (i === 0 ? t.value.startPoint : i === last.value ? t.value.endPoint : "");
const directions = (s: PreviewRouteStop) => `https://www.openstreetmap.org/directions?route=%3B${s.lat}%2C${s.lng}`;
</script>

<template>
  <!-- Walk: one stop at a time. -->
  <section v-if="stop && walking !== null" class="flex min-h-full flex-col gap-[0.9em]" :aria-label="t.stopOf(stop.number, stops.length)">
    <div class="flex items-center gap-[0.7em]">
      <button
        type="button"
        class="flex h-[2.2em] w-[2.2em] shrink-0 items-center justify-center rounded-full border border-[var(--t-border)] bg-[var(--t-bg)]"
        :aria-label="t.close"
        @click="walk(null)"
      >
        <X class="h-[1.1em] w-[1.1em]" aria-hidden="true" />
      </button>
      <div class="min-w-0 flex-1">
        <p class="text-[0.75em] font-extrabold uppercase tracking-[0.08em] text-[var(--t-accent)]" aria-live="polite">
          {{ t.stopOf(stop.number, stops.length) }}
        </p>
        <div class="mt-[0.3em] h-[0.3em] overflow-hidden rounded-full bg-[var(--t-tint)]" aria-hidden="true">
          <div class="h-full rounded-full bg-[var(--t-primary)] transition-[width] duration-300" :style="{ width: `${((walking + 1) / stops.length) * 100}%` }" />
        </div>
      </div>
    </div>

    <div v-if="showMap" class="overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)]">
      <GeoMapCanvas
        :view="view"
        :bounds="null"
        :frame="frame"
        fit-to-bounds
        :markers="markers"
        :lines="lines"
        colour="var(--t-primary)"
        :height="wide ? '16em' : '11em'"
        :label="`${t.routeMap}: ${placed.length} / ${stops.length}`"
        @marker-click="(key: string) => walk(Number(key) - 1)"
      />
    </div>

    <article class="flex flex-col gap-[0.5em]" :class="{ 'opacity-60': stop.muted }">
      <img v-if="stop.image" :src="stop.image.url" :alt="stop.image.alt" class="w-full rounded-[var(--t-radius)] object-cover" :class="wide ? 'max-h-[20em]' : 'max-h-[12em]'" />
      <h2 class="text-[1.35em] font-extrabold leading-tight [font-family:var(--t-heading)]">{{ stop.title }}</h2>
      <p v-if="rowNote(stop, walking)" class="text-[0.8em] font-bold uppercase tracking-[0.05em] text-[var(--t-accent)]">{{ rowNote(stop, walking) }}</p>
      <template v-if="stop.text">
        <p class="whitespace-pre-line leading-relaxed" :class="{ missing: stop.text.missing }">{{ stop.text.text }}</p>
        <span v-if="stop.text.missing" class="missing-label">{{ missingNote }}</span>
      </template>
      <div class="mt-[0.3em] flex flex-wrap gap-[0.5em]">
        <button
          v-if="navigable && stop.target"
          type="button"
          class="inline-flex items-center rounded-full bg-[var(--t-tint)] px-[1em] py-[0.45em] text-[0.85em] font-bold text-[var(--t-accent)]"
          @click="emit('open', stop.target)"
        >
          {{ t.viewDetails }}
        </button>
        <a
          v-if="stop.lat !== null && stop.lng !== null && !indoor"
          :href="directions(stop)"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-[0.35em] rounded-full border border-[var(--t-border)] px-[1em] py-[0.45em] text-[0.85em] font-bold text-[var(--t-accent)] no-underline"
        >
          <Navigation class="h-[1em] w-[1em]" aria-hidden="true" />{{ t.directions }}
        </a>
      </div>
    </article>

    <div class="sticky bottom-0 mt-auto flex gap-[0.6em] bg-[var(--t-bg)] pb-[0.2em] pt-[0.6em]">
      <button
        type="button"
        class="inline-flex flex-1 items-center justify-center gap-[0.4em] rounded-[calc(var(--t-radius)*0.8)] border border-[var(--t-border)] px-[1em] py-[0.8em] font-bold disabled:opacity-40"
        :disabled="walking === 0"
        @click="walk(walking - 1)"
      >
        <ArrowLeft class="h-[1em] w-[1em]" aria-hidden="true" />{{ t.previous }}
      </button>
      <button
        type="button"
        class="inline-flex flex-[1.4] items-center justify-center gap-[0.4em] rounded-[calc(var(--t-radius)*0.8)] bg-[var(--t-primary)] px-[1em] py-[0.8em] font-bold text-[var(--t-on-primary)]"
        @click="walk(walking < last ? walking + 1 : null)"
      >
        {{ walking < last ? t.next : t.finish }}<ArrowRight v-if="walking < last" class="h-[1em] w-[1em]" aria-hidden="true" />
      </button>
    </div>
  </section>

  <!-- Overview: map card, stop rows, Start the route. -->
  <section v-else class="flex flex-col gap-[0.8em]" :aria-label="t.stops">
    <div v-if="showMap" class="relative overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)]">
      <GeoMapCanvas
        :view="view"
        :bounds="null"
        :frame="frame"
        fit-to-bounds
        :fit-key="mapOpen ? 'open' : 'closed'"
        :markers="markers"
        :lines="lines"
        colour="var(--t-primary)"
        :height="mapHeight"
        :label="`${t.routeMap}: ${placed.length} / ${stops.length}`"
        @marker-click="(key: string) => walk(Number(key) - 1)"
      />
      <button
        type="button"
        class="absolute right-[0.6em] top-[0.6em] z-[500] rounded-full bg-white px-[0.9em] py-[0.4em] text-[0.8em] font-semibold text-[#111827] shadow-[0_2px_8px_rgba(0,0,0,0.18)]"
        :aria-pressed="mapOpen"
        @click="mapOpen = !mapOpen"
      >
        {{ mapOpen ? t.closeMap : t.openMap }}
      </button>
    </div>

    <h2 class="mt-[0.4em] text-[0.8em] font-extrabold uppercase tracking-[0.12em] text-[var(--t-muted)]">{{ t.stops }}</h2>
    <ol class="flex flex-col gap-[0.6em]">
      <li v-for="(s, i) in stops" :key="s.number">
        <button
          type="button"
          class="flex w-full items-center gap-[0.8em] rounded-[var(--t-radius)] border border-[var(--t-border)] bg-[var(--t-bg)] p-[0.5em] text-start hover:border-[var(--t-primary)]"
          :class="{ 'opacity-60': s.muted }"
          @click="walk(i)"
        >
          <span class="relative h-[3.6em] w-[3.6em] shrink-0 overflow-hidden rounded-[calc(var(--t-radius)*0.7)] bg-[linear-gradient(135deg,var(--t-tint),color-mix(in_srgb,var(--t-primary)_25%,var(--t-tint)))]">
            <img v-if="s.image" :src="s.image.url" alt="" class="h-full w-full object-cover" />
            <span class="absolute left-[0.25em] top-[0.25em] flex h-[1.45em] w-[1.45em] items-center justify-center rounded-full bg-white text-[0.75em] font-extrabold text-[#111827] shadow-[0_1px_3px_rgba(0,0,0,0.25)]">
              {{ s.number }}
            </span>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-bold leading-snug">{{ s.title }}</span>
            <span v-if="rowNote(s, i)" class="block truncate text-[0.82em] text-[var(--t-muted)]">{{ rowNote(s, i) }}</span>
          </span>
          <ChevronRight class="h-[1.1em] w-[1.1em] shrink-0 text-[var(--t-muted)]" aria-hidden="true" />
        </button>
      </li>
    </ol>

  </section>
</template>

<style scoped>
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
.missing-label {
  display: inline-block;
  font-size: 0.7em;
  font-weight: 700;
  color: #b91c1c;
}
</style>
