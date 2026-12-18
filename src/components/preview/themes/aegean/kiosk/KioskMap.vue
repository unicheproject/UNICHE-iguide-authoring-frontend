<script setup lang="ts">
/*
 * A place's map on the kiosk (owner design, D-141): tabs by kind with their counts and colours (all, points of
 * interest, routes, events), Category chips, the map with its legend, and the results as cards. Touching a result
 * shows it on the map; touching it again opens it. "Clear" (in the footer) resets the choices.
 */
import { computed, ref } from "vue";
import { CalendarDays, MapPin, Route as RouteIcon } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker, type CanvasRoute, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { categoryName } from "../content";
import { previewStrings } from "@/components/preview/strings";
import { EVENT_COLOUR, POI_COLOUR, frameOf, kioskItems, type KioskKind } from "../items";

const props = defineProps<{ placeId: string; ctx: PreviewContext }>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const t = computed(() => previewStrings(props.ctx.language));
/** What the map can show: guides have no place of their own. */
const all = computed(() => kioskItems(props.ctx, props.placeId).filter((i) => i.kind !== "guide"));

type Tab = "all" | Exclude<KioskKind, "guide">;
const tab = ref<Tab>("all");
const category = ref<string | null>(null);
const selected = ref<string | null>(null);

const COLOURS: Record<Exclude<KioskKind, "guide">, string> = { poi: POI_COLOUR, route: ROUTE_COLOUR, event: EVENT_COLOUR };
const tabs = computed(() => [
  { key: "all" as Tab, label: t.value.all, n: all.value.length, colour: "var(--t-text)" },
  { key: "poi" as Tab, label: t.value.poisLong, n: all.value.filter((i) => i.kind === "poi").length, colour: COLOURS.poi },
  { key: "route" as Tab, label: t.value.routes, n: all.value.filter((i) => i.kind === "route").length, colour: COLOURS.route },
  { key: "event" as Tab, label: t.value.events, n: all.value.filter((i) => i.kind === "event").length, colour: COLOURS.event },
]);
const ofTab = computed(() => (tab.value === "all" ? all.value : all.value.filter((i) => i.kind === tab.value)));
/** The Categories of what the tab shows, in the order they first appear. */
const categories = computed(() => {
  const seen = new Map<string, string>();
  for (const i of ofTab.value) {
    const name = i.categoryId ? categoryName(props.ctx.data, i.categoryId, props.ctx.language, props.ctx.defaultLanguage) : null;
    if (i.categoryId && name && !seen.has(i.categoryId)) seen.set(i.categoryId, name);
  }
  return [...seen].map(([id, name]) => ({ id, name }));
});
const shown = computed(() => (category.value ? ofTab.value.filter((i) => i.categoryId === category.value) : ofTab.value));

function chooseTab(next: Tab) {
  tab.value = next;
  category.value = null;
  selected.value = null;
}
function chooseCategory(id: string | null) {
  category.value = id;
  selected.value = null;
}
/** The first touch shows a result on the map; the second opens it. */
function touch(key: string) {
  const item = shown.value.find((i) => i.key === key);
  if (!item) return;
  if (selected.value === key) emit("open", item.target);
  else selected.value = key;
}
function clear() {
  chooseTab("all");
}
defineExpose({ clear, selected });

const markers = computed<CanvasMarker[]>(() =>
  shown.value
    .filter((i) => i.at && i.kind !== "route")
    .map((i) => ({
      key: i.key,
      lat: i.at![0],
      lng: i.at![1],
      label: "",
      title: i.title,
      kind: i.kind === "event" ? ("event" as const) : ("poi" as const),
      showLabel: selected.value === i.key,
      selected: selected.value === i.key,
      clickable: true,
      colour: i.kind === "event" ? EVENT_COLOUR : undefined,
    })),
);
const routes = computed<CanvasRoute[]>(() =>
  shown.value.filter((i) => i.points && i.points.length > 1).map((i) => ({ key: i.key, points: i.points!, selected: selected.value === i.key })),
);
const everything = computed<LatLng[]>(() => [...markers.value.map((m) => [m.lat, m.lng] as LatLng), ...routes.value.flatMap((r) => r.points)]);
/** The map fits what is shown, or the selected result. */
const frame = computed(() => {
  const s = selected.value ? shown.value.find((i) => i.key === selected.value) : null;
  const focus = s ? (s.points?.length ? s.points : s.at ? [s.at] : []) : [];
  return frameOf(focus.length ? focus : everything.value);
});
const view = computed(() => {
  const p = everything.value[0];
  return p ? { lat: p[0], lng: p[1], zoom: 11 } : { lat: 0, lng: 0, zoom: 2 };
});
const kindName = (k: KioskKind) => ({ poi: t.value.poi, route: t.value.route, guide: t.value.guide, event: t.value.event })[k];
const ICONS = { poi: MapPin, route: RouteIcon, guide: MapPin, event: CalendarDays };
const legend = computed(() =>
  [
    { kind: "poi", label: t.value.pointsChip, show: shown.value.some((i) => i.kind === "poi") },
    { kind: "route", label: t.value.routes, show: shown.value.some((i) => i.kind === "route") },
    { kind: "event", label: t.value.events, show: shown.value.some((i) => i.kind === "event") },
  ].filter((x) => x.show),
);
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- Kind tabs -->
    <div class="grid flex-none grid-cols-4 gap-[0.45em] px-[1.2em] pt-[0.9em]" role="tablist">
      <button
        v-for="x in tabs"
        :key="x.key"
        type="button"
        role="tab"
        class="flex items-center justify-center gap-[0.45em] rounded-[var(--t-radius)] px-[0.5em] py-[0.6em] text-[0.55em] font-bold leading-tight"
        :class="tab === x.key ? 'bg-[var(--t-primary)] text-[var(--t-on-primary)]' : 'kiosk-surface'"
        :aria-selected="tab === x.key"
        @click="chooseTab(x.key)"
      >
        <span class="h-[0.7em] w-[0.7em] flex-none rounded-full" :class="x.key === 'event' ? 'rotate-45 rounded-[2px]' : ''" :style="{ background: tab === x.key ? 'currentColor' : x.colour }" aria-hidden="true"></span>
        <span class="text-center">{{ x.label }}</span>
        <span class="tabular-nums opacity-80">{{ x.n }}</span>
      </button>
    </div>

    <!-- Category chips -->
    <div v-if="categories.length" class="flex flex-none gap-[0.4em] overflow-x-auto px-[1.2em] pb-[0.2em] pt-[0.6em] [scrollbar-width:none]" role="group" :aria-label="t.categoryLabel">
      <button type="button" class="kiosk-chip" :aria-pressed="category === null" @click="chooseCategory(null)">{{ t.allCategories }}</button>
      <button v-for="c in categories" :key="c.id" type="button" class="kiosk-chip" :aria-pressed="category === c.id" @click="chooseCategory(c.id)">{{ c.name }}</button>
    </div>

    <!-- The map -->
    <div class="kiosk-map relative mt-[0.7em] min-h-0 flex-1 border-y border-[var(--t-border)]">
      <GeoMapCanvas
        app
        :view="view"
        :bounds="null"
        :frame="frame"
        fit-to-bounds
        :markers="markers"
        :routes="routes"
        :colour="POI_COLOUR"
        height="100%"
        :label="t.map"
        @marker-click="touch"
      />
      <ul v-if="legend.length" class="absolute left-[0.6em] top-[0.6em] z-[500] flex gap-[0.8em] rounded-[calc(var(--t-radius)*0.7)] bg-[var(--t-surface,var(--t-bg))] px-[0.7em] py-[0.35em] text-[0.5em] font-semibold shadow-[0_1px_4px_rgba(0,0,0,0.15)]">
        <li v-for="l in legend" :key="l.kind" class="flex items-center gap-[0.35em]">
          <span v-if="l.kind === 'route'" class="h-0 w-[1.4em] border-t-[3px] border-dashed" :style="{ borderColor: ROUTE_COLOUR }" aria-hidden="true"></span>
          <span v-else class="h-[0.75em] w-[0.75em]" :class="l.kind === 'event' ? 'rotate-45 rounded-[2px]' : 'rounded-full'" :style="{ background: l.kind === 'event' ? EVENT_COLOUR : POI_COLOUR }" aria-hidden="true"></span>
          {{ l.label }}
        </li>
      </ul>
    </div>

    <!-- Results -->
    <section class="flex-none px-[1.2em] pb-[0.8em] pt-[0.7em]" :aria-label="t.results">
      <div class="mb-[0.5em] flex items-baseline justify-between">
        <h2 class="text-[0.85em] font-bold [font-family:var(--t-heading)]">{{ t.results }}</h2>
        <span class="text-[0.55em] text-[var(--t-muted)]">{{ t.resultsN(shown.length) }}</span>
      </div>
      <div v-if="shown.length" class="-mx-[1.2em] flex gap-[0.5em] overflow-x-auto px-[1.2em] pb-[0.3em] [scrollbar-width:none]">
        <button
          v-for="i in shown"
          :key="i.key"
          type="button"
          class="kiosk-surface flex w-[8.2em] flex-none flex-col overflow-hidden text-start"
          :class="{ 'ring-[3px] ring-[var(--t-primary)]': selected === i.key }"
          :aria-pressed="selected === i.key"
          @click="touch(i.key)"
        >
          <span class="flex h-[4.6em] w-full items-center justify-center bg-[var(--t-tint)]">
            <img v-if="i.image" :src="i.image" alt="" class="h-full w-full object-cover" />
            <component :is="ICONS[i.kind]" v-else class="h-[1.1em] w-[1.1em] text-[var(--t-muted)]" aria-hidden="true" />
          </span>
          <span class="flex flex-col gap-[0.2em] px-[0.6em] pb-[0.6em] pt-[0.45em]">
            <span class="text-[0.45em] font-bold uppercase tracking-[0.06em]" :style="{ color: i.kind === 'poi' ? POI_COLOUR : i.kind === 'route' ? ROUTE_COLOUR : EVENT_COLOUR }">{{ kindName(i.kind) }}</span>
            <span class="line-clamp-2 text-[0.6em] font-bold leading-snug">{{ i.title }}</span>
          </span>
        </button>
      </div>
      <p v-else class="text-[0.6em] text-[var(--t-muted)]">{{ t.nothingHere }}</p>
    </section>
  </div>
</template>

<style scoped>
.kiosk-surface {
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
.kiosk-chip {
  flex: none;
  border-radius: 999px;
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 0 0 1px var(--t-border);
  padding: 0.45em 1em;
  font-size: 0.5em;
  font-weight: 600;
  white-space: nowrap;
}
.kiosk-chip[aria-pressed="true"] {
  background: #ede7fa;
  color: #4a1fa8;
  box-shadow: 0 0 0 1.5px #4a1fa8;
}
/* The kiosk draws its own legend; zoom stays. */
/* Zoom only: no recentre or full-screen button, and the kiosk's own legend. */
.kiosk-map :deep(.ig-map-legend),
.kiosk-map :deep(.ig-map-group:not(:first-child)) {
  display: none;
}
</style>
