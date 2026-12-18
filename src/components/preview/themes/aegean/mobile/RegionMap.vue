<script setup lang="ts">
/*
 * A region's whole map on a phone (owner design "Γ · Χάρτης", D-138): the map fills the screen under the floating
 * header (back, search, language); chips choose what it shows (all, points of interest, routes, events, with their
 * counts and colours); points of interest are pins in the theme's colour, routes dotted orange lines, events green
 * pins; a sheet at the foot names the region and lists the results, each opening its page.
 */
import { computed, ref } from "vue";
import { ChevronRight } from "lucide-vue-next";
import GeoMapCanvas, { type Bounds, type CanvasMarker, type CanvasRoute, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { EVENT_COLOUR, POI_COLOUR, frameOf, kioskItems, type KioskKind } from "../items";
import { previewStrings } from "@/components/preview/strings";

const props = defineProps<{ ctx: PreviewContext; placeId: string; title: string; query: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const t = computed(() => previewStrings(props.ctx.language));
type Kind = Exclude<KioskKind, "guide">;
const all = computed(() => kioskItems(props.ctx, props.placeId).filter((i) => i.kind !== "guide"));
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(props.ctx.language ?? undefined);
const found = computed(() => {
  const q = fold(props.query.trim());
  return q ? all.value.filter((i) => fold(i.title).includes(q)) : all.value;
});

const chosen = ref<"all" | Kind>("all");
const COLOUR: Record<Kind, string> = { poi: POI_COLOUR, route: ROUTE_COLOUR, event: EVENT_COLOUR };
const chips = computed(() => [
  { key: "all" as const, label: t.value.all, n: found.value.length, colour: "var(--t-text)" },
  ...(["poi", "route", "event"] as Kind[]).map((k) => ({
    key: k,
    label: k === "poi" ? t.value.pointsChip : k === "route" ? t.value.routes : t.value.events,
    n: found.value.filter((i) => i.kind === k).length,
    colour: COLOUR[k],
  })),
]);
const shown = computed(() => (chosen.value === "all" ? found.value : found.value.filter((i) => i.kind === chosen.value)));
const kindName = (k: KioskKind) => ({ poi: t.value.poi, route: t.value.route, guide: t.value.guide, event: t.value.event })[k];
/** "Point of interest · Beaches"; a route's line already starts with its kind. */
const metaOf = (i: (typeof all.value)[number]) => (i.kind === "route" ? i.subtitle : [kindName(i.kind), i.subtitle].filter(Boolean).join(" · "));

const markers = computed<CanvasMarker[]>(() =>
  shown.value
    .filter((i) => i.at && i.kind !== "route")
    .map((i) => ({
      key: i.key,
      lat: i.at![0],
      lng: i.at![1],
      label: "",
      title: i.title,
      kind: "poi" as const,
      showLabel: false,
      clickable: true,
      colour: i.kind === "event" ? EVENT_COLOUR : undefined,
    })),
);
const routes = computed<CanvasRoute[]>(() => shown.value.filter((i) => i.points && i.points.length > 1).map((i) => ({ key: i.key, points: i.points! })));
const points = computed<LatLng[]>(() => [...markers.value.map((m) => [m.lat, m.lng] as LatLng), ...routes.value.flatMap((r) => r.points)]);
const frame = computed<Bounds | null>(() => frameOf(points.value));
const view = computed(() => (points.value[0] ? { lat: points.value[0][0], lng: points.value[0][1], zoom: 11 } : { lat: 0, lng: 0, zoom: 2 }));
function openKey(key: string) {
  const item = all.value.find((i) => i.key === key);
  if (item) emit("open", item.target);
}
</script>

<template>
  <div class="region-fullmap relative h-full min-h-[30em] overflow-hidden">
    <div class="absolute inset-x-0 top-0 bottom-[calc(48%-1.5em)]">
      <GeoMapCanvas
        app
        :view="view"
        :bounds="null"
        :frame="frame"
        :frame-padding="{ top: 110, right: 56, bottom: 48, left: 28 }"
        fit-to-bounds
        :markers="markers"
        :routes="routes"
        :colour="POI_COLOUR"
        height="100%"
        :label="`${t.map}: ${title}`"
        @marker-click="openKey"
      />
    </div>

    <!-- What the map shows: under the floating header. -->
    <div class="absolute inset-x-0 top-[3.9em] z-[500] flex gap-[0.5em] overflow-x-auto px-[1em] pb-[0.3em] [scrollbar-width:none]" role="group" :aria-label="t.map">
      <button
        v-for="c in chips"
        :key="c.key"
        type="button"
        class="flex h-[2.25em] flex-none items-center gap-[0.4em] rounded-full px-[0.8em] text-[0.8em] font-semibold shadow-[0_1px_4px_rgba(20,33,61,0.12)]"
        :class="chosen === c.key ? 'bg-[var(--t-text)] text-[var(--t-bg)]' : 'bg-[var(--t-surface,#fff)] text-[var(--t-text)]'"
        :aria-pressed="chosen === c.key"
        @click="chosen = c.key"
      >
        <span class="h-[0.65em] w-[0.65em] rounded-full" :style="{ background: chosen === c.key && c.key === 'all' ? 'currentColor' : c.colour }" aria-hidden="true"></span>
        {{ c.label }}<span class="opacity-70">{{ c.n }}</span>
      </button>
    </div>

    <!-- The results -->
    <section class="absolute inset-x-0 bottom-0 z-[500] flex h-[48%] flex-col rounded-t-[1.5em] bg-[var(--t-bg)] shadow-[0_-6px_24px_rgba(20,33,61,0.16)]" :aria-label="t.results">
      <div class="flex justify-center pb-[0.25em] pt-[0.6em]" aria-hidden="true"><span class="h-[0.3em] w-[2.5em] rounded-full bg-[var(--t-border)]"></span></div>
      <div class="flex items-baseline justify-between gap-[0.75em] px-[1.25em] pb-[0.75em] pt-[0.4em]">
        <h1 class="truncate text-[1.6em] font-bold [font-family:var(--t-heading)]">{{ title }}</h1>
        <span class="flex-none text-[0.8em] text-[var(--t-muted)]">{{ t.resultsN(shown.length) }}</span>
      </div>
      <ul class="flex min-h-0 flex-1 flex-col gap-[0.5em] overflow-y-auto px-[1em] pb-[1.5em] [scrollbar-width:none]">
        <li v-for="i in shown" :key="i.key">
          <button
            type="button"
            class="flex w-full items-center gap-[0.75em] rounded-[0.9em] border border-[var(--t-border)] bg-[var(--t-surface,#fff)] px-[0.75em] py-[0.6em] text-start"
            @click="emit('open', i.target)"
          >
            <span
              class="flex h-[2.5em] w-[2.5em] flex-none items-center justify-center rounded-[0.6em]"
              :style="{ background: `color-mix(in srgb, ${COLOUR[i.kind as Kind]} 12%, white)` }"
              aria-hidden="true"
            >
              <span class="h-[0.75em] w-[0.75em] rounded-full" :style="{ background: COLOUR[i.kind as Kind] }"></span>
            </span>
            <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
              <strong class="text-[0.88em] leading-snug">{{ i.title }}</strong>
              <span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ metaOf(i) }}</span>
            </span>
            <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </li>
        <li v-if="!shown.length" class="px-[0.25em] text-[0.8em] text-[var(--t-muted)]">{{ t.nothingHere }}</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
/* Only "My location", just above the sheet; the kiosk-style legend is the chips. */
.region-fullmap :deep(.ig-map-legend),
.region-fullmap :deep(.ig-map-group:not(:has(.is-primary))) {
  display: none;
}
.region-fullmap :deep(.ig-map-button.is-primary) {
  width: 2.6em;
  height: 2.6em;
  border-radius: 0.75em;
  background: #4a1fa8;
  box-shadow: 0 2px 8px rgba(74, 31, 168, 0.35);
}
.region-fullmap :deep(.leaflet-top.leaflet-right) {
  top: auto;
  bottom: 2em;
}
</style>
