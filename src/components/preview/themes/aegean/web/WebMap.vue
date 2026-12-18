<script setup lang="ts">
/*
 * A place's map on the web with the Aegean theme (owner design "Χάρτης — web", D-148). On the left, "Map" with how
 * many results, a search within the place, the kind chips with their counts, the Category, and the results. On the
 * right, the map at full height: what the filters leave out stays in place, faint. A result or a pin, once chosen,
 * grows and gets a card at the bottom right with "Details" and "Close"; zoom and "My location" at the top right,
 * the legend at the bottom left.
 */
import { computed, ref } from "vue";
import { Search } from "lucide-vue-next";
import GeoMapCanvas, { type Bounds, type CanvasMarker, type CanvasRoute, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { regionCards } from "../cards";
import { categoryName } from "../content";
import { EVENT_COLOUR, POI_COLOUR, frameOf, kioskItems, type KioskItem, type KioskKind } from "../items";
import "./web.css";

const props = defineProps<{ ctx: PreviewContext; placeId: string; title: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const t = computed(() => previewStrings(props.ctx.language));
type Kind = Exclude<KioskKind, "guide">;
const KINDS: Kind[] = ["poi", "route", "event"];
const COLOUR: Record<Kind, string> = { poi: POI_COLOUR, route: ROUTE_COLOUR, event: EVENT_COLOUR };
const TINT: Record<Kind, string> = { poi: "#EDE7FA", route: "#FBE9E3", event: "#E5F4EC" };

const all = computed(() => kioskItems(props.ctx, props.placeId).filter((i): i is KioskItem & { kind: Kind } => i.kind !== "guide"));
/** An event's next date, for its tile. */
const dates = computed(() => new Map(regionCards(props.ctx, props.placeId).events.map((e) => [e.target.id, e])));

const kind = ref<"all" | Kind>("all");
const category = ref("all");
const query = ref("");
const chosen = ref<string | null>(null);

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(props.ctx.language ?? undefined);
const matches = (i: KioskItem) =>
  (kind.value === "all" || i.kind === kind.value) &&
  (category.value === "all" || i.categoryId === category.value) &&
  (!query.value.trim() || fold(i.title).includes(fold(query.value.trim())));
const shown = computed(() => all.value.filter(matches));

const chips = computed(() => [
  { key: "all" as const, label: t.value.all, n: all.value.length, colour: "#14213D" },
  ...KINDS.map((k) => ({
    key: k,
    label: k === "poi" ? t.value.poisLong : k === "route" ? t.value.routes : t.value.events,
    n: all.value.filter((i) => i.kind === k).length,
    colour: COLOUR[k],
  })),
]);
const categories = computed(() => {
  const ids = [...new Set(all.value.map((i) => i.categoryId).filter((id): id is string => !!id))];
  return ids
    .map((id) => ({ id, name: categoryName(props.ctx.data, id, props.ctx.language, props.ctx.defaultLanguage) }))
    .filter((c): c is { id: string; name: string } => !!c.name);
});
const kindName = (k: Kind) => ({ poi: t.value.poi, route: t.value.route, event: t.value.event })[k];
/** A route's subtitle starts with its kind, which the eyebrow already says. */
const metaOf = (i: KioskItem) => (i.kind === "route" ? i.subtitle.split(" · ").slice(1).join(" · ") : i.subtitle);
const pick = (key: string) => (chosen.value = chosen.value === key ? null : key);
const selected = computed(() => all.value.find((i) => i.key === chosen.value) ?? null);
function reset() {
  kind.value = "all";
  category.value = "all";
  query.value = "";
  chosen.value = null;
}
const filter = (f: () => void) => {
  f();
  chosen.value = null;
};

// The map: every item in place; what the filters leave out, faint. --------------------------------------------------

const markers = computed<CanvasMarker[]>(() =>
  all.value
    .filter((i) => i.at && i.kind !== "route")
    .map((i) => ({
      key: i.key,
      lat: i.at![0],
      lng: i.at![1],
      label: "",
      title: i.title,
      kind: i.kind === "event" ? ("event" as const) : ("poi" as const),
      showLabel: false,
      clickable: true,
      selected: i.key === chosen.value,
      faded: !matches(i),
      colour: COLOUR[i.kind],
    })),
);
const routes = computed<CanvasRoute[]>(() =>
  all.value
    .filter((i) => i.points && i.points.length > 1)
    .map((i) => ({ key: i.key, points: i.points!, selected: i.key === chosen.value, faded: !matches(i) })),
);
const points = computed<LatLng[]>(() => [...markers.value.map((m) => [m.lat, m.lng] as LatLng), ...routes.value.flatMap((r) => r.points)]);
const frame = computed<Bounds | null>(() => frameOf(points.value));
const view = computed(() => (points.value[0] ? { lat: points.value[0][0], lng: points.value[0][1], zoom: 11 } : { lat: 0, lng: 0, zoom: 2 }));
</script>

<template>
  <div class="flex h-full min-h-[34em]">
    <!-- Filters and results -->
    <aside class="flex w-[29em] max-w-[42%] flex-none flex-col border-e border-[#E5DFD2] bg-[var(--t-bg)]">
      <div class="flex flex-col gap-[0.9em] border-b border-[#ECE7DC] px-[1.3em] pb-[0.9em] pt-[1.3em]">
        <div class="flex items-baseline justify-between gap-[0.8em]">
          <h1 class="text-[1.9em] font-bold [font-family:var(--t-heading)]">{{ t.map }}</h1>
          <span class="text-[0.8em] text-[var(--t-muted)]">{{ t.resultsN(shown.length) }}</span>
        </div>
        <label class="flex h-[2.75em] items-center gap-[0.5em] rounded-[0.75em] border border-[#DDD6C8] bg-white px-[0.9em]">
          <Search class="h-[1em] w-[1em] flex-none text-[var(--t-muted)]" aria-hidden="true" />
          <input
            :value="query"
            type="search"
            class="w-full bg-transparent text-[0.88em] outline-none"
            :placeholder="t.searchArea"
            :aria-label="t.searchArea"
            @input="filter(() => (query = ($event.target as HTMLInputElement).value))"
          />
        </label>
        <div class="flex flex-wrap gap-[0.5em]" role="group" :aria-label="t.typeLabel">
          <button
            v-for="c in chips"
            :key="c.key"
            type="button"
            class="flex h-[2.25em] items-center gap-[0.4em] rounded-full border px-[0.75em] text-[0.8em] font-semibold"
            :class="kind === c.key ? 'border-[#14213D] bg-[#14213D] text-white' : 'border-[#DDD6C8] bg-white text-[#14213D]'"
            :aria-pressed="kind === c.key"
            @click="filter(() => (kind = c.key))"
          >
            <span class="h-[0.6em] w-[0.6em] rounded-full" :style="{ background: kind === c.key && c.key === 'all' ? '#fff' : c.colour }" aria-hidden="true"></span>
            {{ c.label }}<span class="opacity-70">{{ c.n }}</span>
          </button>
        </div>
        <label v-if="categories.length" class="flex flex-col gap-[0.35em] text-[0.75em] font-semibold text-[var(--t-muted)]">
          {{ t.categoryLabel }}
          <select
            :value="category"
            class="h-[2.75em] rounded-[0.75em] border border-[#DDD6C8] bg-white px-[0.75em] text-[1.17em] font-medium text-[#14213D]"
            @change="filter(() => (category = ($event.target as HTMLSelectElement).value))"
          >
            <option value="all">{{ t.allCategories }}</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
      </div>

      <ul class="flex min-h-0 flex-1 flex-col gap-[0.5em] overflow-y-auto px-[1em] pb-[1.5em] pt-[0.9em] [scrollbar-width:none]">
        <li v-for="i in shown" :key="i.key">
          <button
            type="button"
            class="flex w-full items-center gap-[0.75em] rounded-[0.9em] border-[1.5px] p-[0.6em] text-start"
            :class="chosen === i.key ? 'border-[#4A1FA8] bg-[#F7F4FD]' : 'border-[#EFEAE0] bg-white'"
            :aria-pressed="chosen === i.key"
            @click="pick(i.key)"
          >
            <span
              v-if="i.kind === 'event'"
              class="flex h-[3.75em] w-[3.75em] flex-none flex-col items-center justify-center rounded-[0.6em] bg-[#E5F4EC] text-[#1F6B45]"
            >
              <strong class="text-[1.05em] leading-none">{{ dates.get(i.target.id)?.day ?? "—" }}</strong>
              <span class="mt-[0.2em] text-[0.62em] font-bold">{{ dates.get(i.target.id)?.month }}</span>
            </span>
            <img v-else-if="i.image" :src="i.image" alt="" class="h-[3.75em] w-[3.75em] flex-none rounded-[0.6em] object-cover" />
            <span v-else class="h-[3.75em] w-[3.75em] flex-none rounded-[0.6em]" :style="{ background: TINT[i.kind] }" aria-hidden="true"></span>
            <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]">
              <span class="text-[0.68em] font-bold uppercase tracking-[0.05em]" :style="{ color: COLOUR[i.kind] }">{{ kindName(i.kind) }}</span>
              <strong class="text-[0.88em] leading-snug">{{ i.title }}</strong>
              <span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ metaOf(i) }}</span>
            </span>
          </button>
        </li>
        <li v-if="!shown.length" class="flex flex-col items-center gap-[0.8em] px-[0.5em] py-[2em] text-center">
          <span class="text-[0.88em] text-[var(--t-muted)]">{{ t.noMatch }}</span>
          <button type="button" class="h-[2.5em] rounded-[0.6em] border border-[#DDD6C8] bg-white px-[1em] text-[0.8em] font-semibold" @click="reset">{{ t.clearFilters }}</button>
        </li>
      </ul>
    </aside>

    <!-- The map -->
    <section class="aw-map relative min-w-0 flex-1 overflow-hidden bg-[#CFE2E8]" :aria-label="t.map">
      <GeoMapCanvas
        app
        :view="view"
        :bounds="null"
        :frame="frame"
        :frame-padding="{ top: 40, right: 90, bottom: 60, left: 40 }"
        fit-to-bounds
        :markers="markers"
        :routes="routes"
        :colour="POI_COLOUR"
        height="100%"
        :label="`${t.map}: ${title}`"
        @marker-click="pick"
      />

      <!-- The legend -->
      <div v-if="!selected" class="absolute bottom-[1.3em] left-[1.3em] z-[500] flex gap-[1em] rounded-[0.75em] bg-white/95 px-[0.9em] py-[0.6em] text-[0.75em] font-semibold text-[#3A4256] shadow-[0_2px_8px_rgba(20,33,61,0.12)]">
        <span class="flex items-center gap-[0.4em]"><span class="h-[0.75em] w-[0.75em] rounded-full bg-[#4A1FA8]" aria-hidden="true"></span>{{ t.poi }}</span>
        <span class="flex items-center gap-[0.4em]"><span class="h-0 w-[1.4em] border-t-[3px] border-dashed border-[#D2542D]" aria-hidden="true"></span>{{ t.route }}</span>
        <span class="flex items-center gap-[0.4em]"><span class="h-[0.65em] w-[0.65em] rotate-45 bg-[#1F8A55]" aria-hidden="true"></span>{{ t.event }}</span>
      </div>

      <!-- The chosen one -->
      <div v-if="selected" class="absolute bottom-[1.3em] right-[1.3em] z-[600] w-[22.5em] max-w-[calc(100%-2.6em)] overflow-hidden rounded-[1.1em] bg-white shadow-[0_10px_30px_rgba(20,33,61,0.22)]">
        <img v-if="selected.image" :src="selected.image" alt="" class="h-[9.4em] w-full object-cover" />
        <div class="flex flex-col gap-[0.35em] p-[1em]">
          <span class="text-[0.68em] font-bold uppercase tracking-[0.05em] text-[#6B6458]">{{ kindName(selected.kind) }}</span>
          <strong class="text-[1.05em] leading-snug">{{ selected.title }}</strong>
          <span class="text-[0.8em] text-[var(--t-muted)]">{{ metaOf(selected) }}</span>
          <div class="mt-[0.5em] flex gap-[0.5em]">
            <button type="button" class="h-[2.6em] flex-1 rounded-[0.6em] bg-[#4A1FA8] text-[0.8em] font-bold text-white" @click="emit('open', selected.target)">{{ t.viewDetails }}</button>
            <button type="button" class="h-[2.6em] rounded-[0.6em] border border-[#DDD6C8] bg-white px-[0.9em] text-[0.8em] font-semibold" @click="chosen = null">{{ t.close }}</button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Zoom and "My location" as rounded squares at the top right, the locate one purple; the canvas' own legend and
   full-screen button give way to the design's legend. */
.aw-map :deep(.ig-map-legend),
.aw-map :deep(.ig-map-group:has(.ig-map-button:not(.is-primary)):not(:first-child)) {
  display: none;
}
.aw-map :deep(.ig-map-button) {
  width: 2.75em;
  height: 2.75em;
  border-radius: 0.75em;
  box-shadow: 0 2px 8px rgba(20, 33, 61, 0.15);
}
.aw-map :deep(.ig-map-button.is-primary) {
  background: #4a1fa8;
  box-shadow: 0 2px 8px rgba(74, 31, 168, 0.35);
}
.aw-map :deep(.leaflet-top.leaflet-right) {
  top: 0.7em;
  right: 0.7em;
}
</style>
