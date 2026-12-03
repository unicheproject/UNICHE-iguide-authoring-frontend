<script setup lang="ts">
/**
 * The visitor map as the owner's design draws it (DECISIONS.md D-086), shared by the Map editor and Preview in app:
 * a "Find a place" list beside the map (under it when narrow), All / Points of interest / Routes tabs over the map
 * with a Category choice (`13` §2: one type and one Category), the count shown, and a popup card with "View details"
 * and "Directions" for the pin or route picked from the map or the list. Places always show, whatever the filter
 * (`03` §7). Sizes are in em, so the same map follows the CMS root size in the editor and the device's text size in
 * the preview. The list goes under the map when the map's own width is narrow.
 */
import { ChevronRight, MapPin, Search, X } from "lucide-vue-next";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import GeoMapCanvas, { type Bounds, type CanvasMarker, type CanvasRoute, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import { PIN_COLOUR } from "@/components/map/mapStyle";
import { searchArea, type AreaResult } from "@/platform/maps";

export interface VisitorMapItem {
  key: string;
  kind: "poi" | "place" | "route";
  title: string;
  /** "Point of interest · Monuments", "Route · 2.4 km · 45 min". */
  subtitle: string;
  /** The popup's eyebrow: "Point of interest", "Place", "Route". */
  typeLabel: string;
  /** Where the pin sits; for a route, its first stop. */
  lat: number;
  lng: number;
  /** A route's line. */
  points?: LatLng[];
  /** The item's Category and its parent, for the visitor filter. */
  categoryIds?: string[];
  /** Placed but hidden from visitors by the map's visibility (Map editor only). */
  muted?: boolean;
  draggable?: boolean;
}

export interface VisitorMapCategory {
  id: string;
  name: string;
  scope: "POI" | "ROUTE";
}

type Tab = "" | "poi" | "route";

const props = withDefaults(
  defineProps<{
    name: string;
    items: VisitorMapItem[];
    view: { lat: number; lng: number; zoom: number };
    bounds: Bounds | null;
    /** "Visitors can filter": shows the tabs and the Category choice. */
    filterEnabled?: boolean;
    categories?: VisitorMapCategory[];
    editBounds?: boolean;
    limitToBounds?: boolean;
    fitToBounds?: boolean;
    /** The list goes under the map, as on a phone. */
    stacked?: boolean;
    mapHeight?: string;
    colour?: string;
    /** "View details" is offered; off where there is nowhere to go. */
    details?: boolean;
  }>(),
  {
    filterEnabled: true,
    categories: () => [],
    editBounds: false,
    limitToBounds: true,
    fitToBounds: false,
    stacked: false,
    mapHeight: "32em",
    colour: PIN_COLOUR,
    details: true,
  },
);
const emit = defineEmits<{
  details: [item: VisitorMapItem];
  boundsChange: [bounds: Bounds];
  markerMove: [key: string, lat: number, lng: number];
  viewChange: [view: { lat: number; lng: number; zoom: number }];
  /** A pin or row was picked; the map may pan to show it, which is not the author's own move. */
  select: [item: VisitorMapItem];
  /** The pointer, wheel or keyboard acted on the map itself, so the move that follows is the author's. */
  gesture: [];
}>();

const canvas = ref<InstanceType<typeof GeoMapCanvas> | null>(null);
const mapCard = ref<HTMLElement | null>(null);
const popupEl = ref<HTMLElement | null>(null);

// Filter ---------------------------------------------------------------------------------------------------
const tab = ref<Tab>("");
const category = ref("");
const query = ref("");

/*
 * Locations (D-090): typing narrows what is placed; Enter also looks the words up as a location inside the map's area
 * on OpenStreetMap Nominatim, which allows about one request a second and no search-as-you-type. The locations found
 * are listed in "Find a place" under the matching placed items (D-091); picking one moves the map there and the
 * location stays at the top of the list until cleared. The bounds still hold.
 */
type Lookup = { state: "idle" } | { state: "loading" } | { state: "done"; results: AreaResult[] } | { state: "error" };
const lookup = ref<Lookup>({ state: "idle" });
const found = ref<{ lat: number; lng: number; label: string; rest: string } | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
const focusSearch = () => searchInput.value?.focus();
let lastLookup = 0;
watch(query, (q) => {
  lookup.value = { state: "idle" };
  if (q.trim()) found.value = null;
});
async function findLocation() {
  const q = query.value.trim();
  if (!q || lookup.value.state === "loading" || Date.now() - lastLookup < 1100) return;
  lastLookup = Date.now();
  lookup.value = { state: "loading" };
  try {
    const results = await searchArea(q, null, props.bounds ?? canvas.value?.viewBounds() ?? null);
    if (query.value.trim() === q) lookup.value = { state: "done", results };
  } catch {
    if (query.value.trim() === q) lookup.value = { state: "error" };
  }
}
function goTo(result: AreaResult) {
  const [south, north, west, east] = result.bounds;
  const lat = (south + north) / 2;
  const lng = (west + east) / 2;
  query.value = "";
  close();
  found.value = { lat, lng, label: result.name, rest: result.rest };
  canvas.value?.showPoint(lat, lng);
}
function onGesture(e: Event) {
  // The search, filters, and popup sit on the map but do not move it; only the map itself is the author's gesture.
  if ((e.target as Element | null)?.closest?.(".vm-filter, .vm-popup")) return;
  emit("gesture");
}
const filtering = computed(() => props.filterEnabled && !props.editBounds);

const counts = computed(() => ({
  "": props.items.length,
  poi: props.items.filter((i) => i.kind === "poi").length,
  route: props.items.filter((i) => i.kind === "route").length,
}));
const tabs = computed(() =>
  (
    [
      { key: "" as Tab, label: "All" },
      { key: "poi" as Tab, label: "Points of interest" },
      { key: "route" as Tab, label: "Routes" },
    ] as const
  ).filter((t) => t.key === "" || counts.value[t.key] > 0),
);
const tabCategories = computed(() =>
  props.categories.filter((c) => (tab.value === "poi" ? c.scope === "POI" : tab.value === "route" ? c.scope === "ROUTE" : true)),
);
watch(tab, () => {
  if (category.value && !tabCategories.value.some((c) => c.id === category.value)) category.value = "";
});

function passesFilter(item: VisitorMapItem): boolean {
  if (!filtering.value || item.kind === "place") return true;
  if (tab.value && tab.value !== item.kind) return false;
  if (category.value) return !!item.categoryIds?.includes(category.value);
  return true;
}
/** The search on the map narrows the pins, routes, and list alike, together with the filter. */
function passesSearch(item: VisitorMapItem): boolean {
  const q = query.value.trim().toLocaleLowerCase();
  return !q || props.editBounds || `${item.title} ${item.subtitle}`.toLocaleLowerCase().includes(q);
}
const shown = computed(() => props.items.filter((i) => passesFilter(i) && passesSearch(i)));
const listed = shown;
const countLabel = computed(() => `${shown.value.length} of ${props.items.length} ${props.items.length === 1 ? "place" : "places"} shown`);

// Selection and popup ------------------------------------------------------------------------------------------
const selectedKey = ref<string | null>(null);
const selected = computed(() => shown.value.find((i) => i.key === selectedKey.value) ?? null);
watch(shown, () => {
  if (selectedKey.value && !selected.value) selectedKey.value = null;
});
watch(
  () => props.editBounds,
  (editing) => {
    if (editing) selectedKey.value = null;
  },
);

function select(item: VisitorMapItem, from: "list" | "map") {
  selectedKey.value = item.key;
  emit("select", item);
  canvas.value?.reveal(item.lat, item.lng);
  if (from === "list") nextTick(place);
}
function close() {
  selectedKey.value = null;
}

const markers = computed<CanvasMarker[]>(() =>
  shown.value
    .filter((i) => i.kind !== "route")
    .map((i) => ({
      key: i.key,
      lat: i.lat,
      lng: i.lng,
      label: "",
      title: i.title,
      kind: i.kind === "place" ? ("place" as const) : ("poi" as const),
      muted: i.muted,
      draggable: i.draggable && !props.editBounds,
      selected: i.key === selectedKey.value,
      clickable: !props.editBounds,
    })),
);
const routes = computed<CanvasRoute[]>(() =>
  shown.value.filter((i) => i.kind === "route" && i.points).map((i) => ({ key: i.key, points: i.points!, selected: i.key === selectedKey.value })),
);

function onMarkerClick(key: string) {
  const item = shown.value.find((i) => i.key === key);
  if (item) select(item, "map");
}

/** Where the popup sits: above the pin, or below it when the pin is near the top. */
const popupAt = ref<{ x: number; y: number; below: boolean } | null>(null);
function place() {
  const item = selected.value;
  const p = item ? canvas.value?.pointOf(item.lat, item.lng) : null;
  if (!item || !p) {
    popupAt.value = null;
    return;
  }
  const height = popupEl.value?.offsetHeight ?? 130;
  const width = mapCard.value?.offsetWidth ?? 0;
  const half = (popupEl.value?.offsetWidth ?? 190) / 2;
  popupAt.value = { x: Math.min(Math.max(p.x, half + 8), Math.max(half + 8, width - half - 8)), y: p.y, below: p.y < height + 24 };
}
watch(selectedKey, () => nextTick(place));

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && selectedKey.value) {
    close();
    e.stopPropagation();
  }
}

const directions = (item: VisitorMapItem) => `https://www.openstreetmap.org/directions?route=%3B${item.lat}%2C${item.lng}`;

let resize: ResizeObserver | null = null;
onMounted(() => {
  resize = new ResizeObserver(() => place());
  if (mapCard.value) resize.observe(mapCard.value);
});
onBeforeUnmount(() => resize?.disconnect());

defineExpose({
  zoomFor: (b: Bounds) => canvas.value?.zoomFor(b) ?? 14,
  currentView: () => canvas.value?.currentView() ?? null,
  zoomBy: (d: number) => canvas.value?.zoomBy(d),
});
</script>

<template>
  <section class="visitor-map" :class="{ stacked }" :style="{ '--vm-accent': colour }" @keydown="onKeydown">
    <header class="vm-head">
      <div class="min-w-0">
        <p class="vm-eyebrow">Visitor map</p>
        <h2 class="vm-title">{{ name }}</h2>
      </div>
      <p class="vm-count" aria-live="polite">{{ countLabel }}</p>
    </header>

    <slot name="tools" />

    <div class="vm-body">
      <div
        ref="mapCard"
        class="vm-map"
        @pointerdown.capture="onGesture"
        @wheel.capture.passive="onGesture"
        @keydown.capture="onGesture"
      >
        <GeoMapCanvas
          ref="canvas"
          :view="view"
          :bounds="bounds"
          :edit-bounds="editBounds"
          :limit-to-bounds="limitToBounds"
          :fit-to-bounds="fitToBounds"
          :markers="markers"
          :routes="routes"
          :colour="colour"
          :found="found"
          :fullscreen-el="mapCard"
          :height="mapHeight"
          :label="`Map ${name}`"
          @marker-click="onMarkerClick"
          @map-click="close"
          @move="place"
          @bounds-change="emit('boundsChange', $event)"
          @marker-move="(key, lat, lng) => emit('markerMove', key, lat, lng)"
          @view-change="emit('viewChange', $event)"
        />

        <div v-if="!editBounds" class="vm-filter">
          <form class="vm-search" role="search" @submit.prevent="findLocation">
            <label>
              <Search class="vm-search-icon" aria-hidden="true" />
              <span class="sr-only">Search the map</span>
              <input
                ref="searchInput"
                v-model="query"
                type="search"
                :placeholder="`Search ${name}`"
                @keydown.escape.stop="query ? (query = '') : (found = null)"
              />
            </label>
            <div v-if="query.trim()" class="vm-lookup" aria-live="polite">
              <p v-if="lookup.state === 'idle'" class="vm-lookup-note">
                Press Enter to find “{{ query.trim() }}” in this area
              </p>
              <p v-else-if="lookup.state === 'loading'" class="vm-lookup-note">Looking up “{{ query.trim() }}”…</p>
              <p v-else-if="lookup.state === 'error'" class="vm-lookup-note">The location search is not reachable. Try again in a moment.</p>
              <p v-else-if="!lookup.results.length" class="vm-lookup-note">No location called “{{ query.trim() }}” in this area.</p>
              <p v-else class="vm-lookup-note">
                {{ lookup.results.length === 1 ? "1 location found" : `${lookup.results.length} locations found` }}: pick it under Find a place
              </p>
            </div>
          </form>
          <div v-if="filtering && items.length" class="vm-tabs" role="group" aria-label="Filter the map">
            <button
              v-for="t in tabs"
              :key="t.key"
              type="button"
              class="vm-tab"
              :class="{ active: tab === t.key }"
              :aria-pressed="tab === t.key"
              @click="tab = t.key"
            >
              {{ t.label }}
            </button>
          </div>
          <select v-if="filtering && items.length && tabCategories.length" v-model="category" class="vm-category" aria-label="Category">
            <option value="">All categories</option>
            <option v-for="c in tabCategories" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>

        <div
          v-if="selected"
          ref="popupEl"
          class="vm-popup"
          :class="{ below: popupAt?.below }"
          :style="popupAt ? { left: `${popupAt.x}px`, top: `${popupAt.y}px` } : { visibility: 'hidden' }"
          role="dialog"
          :aria-label="selected.title"
        >
          <p class="vm-popup-type">{{ selected.typeLabel }}</p>
          <p class="vm-popup-title">{{ selected.title }}</p>
          <p class="vm-popup-sub">{{ selected.subtitle }}</p>
          <div class="vm-popup-actions">
            <button v-if="details" type="button" class="vm-primary" @click="emit('details', selected)">View details</button>
            <a class="vm-secondary" :href="directions(selected)" target="_blank" rel="noopener">Directions</a>
          </div>
        </div>
      </div>

      <div class="vm-list">
        <p class="vm-list-label">Find a place</p>
        <div v-if="found && !editBounds" class="vm-found">
          <button type="button" class="vm-row active" @click="canvas?.showPoint(found.lat, found.lng)">
            <MapPin class="vm-row-icon" aria-hidden="true" />
            <span class="min-w-0 flex-1">
              <span class="vm-row-title">{{ found.label }}</span>
              <span class="vm-row-sub">Location shown on the map<template v-if="found.rest"> · {{ found.rest }}</template></span>
            </span>
          </button>
          <button type="button" class="vm-found-clear" :aria-label="`Remove ${found.label} from the map`" title="Remove from the map" @click="found = null">
            <X aria-hidden="true" />
          </button>
        </div>
        <ul v-if="listed.length" class="vm-rows">
          <li v-for="item in listed" :key="item.key">
            <button type="button" class="vm-row" :class="{ active: item.key === selectedKey }" :aria-pressed="item.key === selectedKey" @click="select(item, 'list')">
              <span class="vm-mark" :class="`is-${item.kind}`" aria-hidden="true"></span>
              <span class="min-w-0 flex-1">
                <span class="vm-row-title">{{ item.title }}</span>
                <span class="vm-row-sub">{{ item.subtitle }}<template v-if="item.muted"> · ⊘ hidden from visitors</template></span>
              </span>
              <ChevronRight class="vm-chevron" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p v-else-if="items.length" class="vm-empty">
          {{ query.trim() ? `Nothing on this map matches “${query.trim()}”.` : "Nothing matches the filter." }}
        </p>
        <div v-else-if="!query.trim() && !editBounds" class="vm-empty">
          <p>Nothing is placed on this map yet. You can still look up a village, street, or landmark in this area.</p>
          <button type="button" class="vm-empty-action" @click="focusSearch"><Search aria-hidden="true" /> Search this area</button>
        </div>

        <section v-if="query.trim() && !editBounds" class="vm-locations" aria-live="polite" aria-label="Locations in this area">
          <p class="vm-list-sub">Locations in this area</p>
          <p v-if="lookup.state === 'idle'" class="vm-empty">Press Enter in the search to look up “{{ query.trim() }}”.</p>
          <p v-else-if="lookup.state === 'loading'" class="vm-empty">Looking up “{{ query.trim() }}”…</p>
          <p v-else-if="lookup.state === 'error'" class="vm-empty">The location search is not reachable. Try again in a moment.</p>
          <p v-else-if="!lookup.results.length" class="vm-empty">No location called “{{ query.trim() }}” in this area.</p>
          <ul v-else class="vm-rows">
            <li v-for="r in lookup.results" :key="r.placeId">
              <button type="button" class="vm-row" @click="goTo(r)">
                <MapPin class="vm-row-icon" aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="vm-row-title">{{ r.name }}</span>
                  <span class="vm-row-sub">{{ r.kind ? `${r.kind} · ` : "" }}{{ r.rest }}</span>
                </span>
                <ChevronRight class="vm-chevron" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The layout follows the room it is given, not the window: the list goes under the map in a narrow editor column and
   in the phone or popover-sized preview alike. */
.visitor-map {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 0.875em;
  min-width: 0;
}
.vm-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1em;
}
.vm-eyebrow {
  font-size: 0.7em;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #6b7280;
}
.vm-title {
  margin-top: 0.15em;
  font-size: 1.5em;
  font-weight: 700;
  line-height: 1.2;
  color: #111827;
}
.vm-count {
  flex: none;
  padding-bottom: 0.2em;
  font-size: 0.8em;
  color: #6b7280;
}
.vm-body {
  display: grid;
  grid-template-columns: 15em minmax(0, 1fr);
  gap: 1em;
  align-items: start;
}
.vm-list {
  order: -1;
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  min-width: 0;
  border: 1px solid #ebebeb;
  border-radius: 1em;
  background: #fff;
  padding: 0.9em 0.5em 0.5em;
}
.stacked .vm-body {
  grid-template-columns: minmax(0, 1fr);
}
.stacked .vm-list {
  order: 1;
}
@container (max-width: 44em) {
  .vm-search {
    flex-basis: 100%;
  }
  .vm-body {
    grid-template-columns: minmax(0, 1fr);
  }
  .vm-list {
    order: 1;
  }
  .vm-rows {
    max-height: 14em;
  }
}
.vm-list-label {
  padding: 0 0.5em;
  font-size: 0.75em;
  font-weight: 700;
  color: #374151;
}
.vm-search {
  position: relative;
  flex: 0 1 17em;
  min-width: 11em;
  pointer-events: auto;
}
/* Search, filter pills, and map buttons share one look (D-088): white pills with a soft shadow, the chosen filter in
   near-black. */
.vm-search input {
  width: 100%;
  border: 1px solid #ececea;
  border-radius: 999px;
  background: #fff;
  padding: 0.7em 1em 0.7em 2.5em;
  font-size: 0.8em;
  color: #111827;
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.14);
}
.vm-search input::placeholder {
  color: #6b7280;
}
.vm-search input:focus-visible {
  outline: 2px solid var(--vm-accent);
  outline-offset: 1px;
}
.vm-search label {
  position: relative;
  display: block;
}
.vm-lookup {
  position: absolute;
  top: calc(100% + 0.4em);
  left: 0;
  right: 0;
  z-index: 1;
  overflow: hidden;
  border-radius: 1em;
  background: #fff;
  box-shadow: 0 6px 20px rgba(17, 24, 39, 0.16);
}
.vm-lookup-note {
  padding: 0.7em 1em;
  font-size: 0.75em;
  color: #4b5563;
}
.vm-search-icon {
  position: absolute;
  top: 50%;
  left: 0.85em;
  width: 0.9em;
  height: 0.9em;
  transform: translateY(-50%);
  color: #6b7280;
}
.vm-rows {
  display: flex;
  flex-direction: column;
  gap: 0.15em;
  max-height: 27em;
  overflow-y: auto;
  border-top: 1px solid #f0f0f0;
  padding-top: 0.4em;
}
.stacked .vm-rows {
  max-height: 14em;
}
.vm-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75em;
  border-radius: 0.6em;
  padding: 0.55em 0.6em;
  text-align: left;
}
.vm-row:hover {
  background: #f7f7f5;
}
.vm-row.active {
  background: color-mix(in srgb, var(--vm-accent) 9%, #fff);
}
.vm-row:focus-visible {
  outline: 2px solid var(--vm-accent);
  outline-offset: -2px;
}
.vm-mark {
  flex: none;
  width: 0.6em;
  height: 0.6em;
  border-radius: 50%;
  background: var(--vm-accent);
}
.vm-mark.is-place {
  border: 2px solid var(--vm-accent);
  background: #fff;
}
.vm-mark.is-route {
  border-radius: 0.15em;
  background: #c2571a;
}
.vm-row-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8em;
  font-weight: 700;
  color: #111827;
}
.vm-row-sub {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.7em;
  color: #6b7280;
}
.vm-chevron {
  flex: none;
  width: 0.9em;
  height: 0.9em;
  color: #9ca3af;
}
.vm-empty {
  padding: 0.5em;
  font-size: 0.8em;
  color: #6b7280;
}
div.vm-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75em;
}
.vm-empty-action {
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  border-radius: 999px;
  background: #111827;
  padding: 0.5em 0.95em;
  font-size: 0.95em;
  font-weight: 600;
  color: #fff;
}
.vm-empty-action:hover {
  background: #374151;
}
.vm-empty-action:focus-visible,
.vm-found-clear:focus-visible {
  outline: 2px solid var(--vm-accent);
  outline-offset: 2px;
}
.vm-empty-action svg {
  width: 1em;
  height: 1em;
}
.vm-list-sub {
  padding: 0.6em 0.5em 0.2em;
  font-size: 0.65em;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #6b7280;
}
.vm-locations {
  border-top: 1px solid #f0f0ee;
}
.vm-row-icon {
  flex: none;
  width: 1em;
  height: 1em;
  color: #111827;
}
.vm-found {
  display: flex;
  align-items: center;
  gap: 0.25em;
}
.vm-found .vm-row {
  min-width: 0;
  flex: 1;
}
.vm-found-clear {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.9em;
  height: 1.9em;
  border-radius: 999px;
  color: #6b7280;
}
.vm-found-clear:hover {
  background: #f3f4f6;
  color: #111827;
}
.vm-found-clear svg {
  width: 0.9em;
  height: 0.9em;
}
.vm-map {
  position: relative;
  /* Its filter bar, popups and Leaflet's controls (z-index up to 1000) stay inside the map, under the page's pinned
     head (z-20) when the page scrolls. */
  isolation: isolate;
  min-width: 0;
  border-radius: 1em;
  background: #eef0ea;
}
.vm-map:fullscreen {
  border-radius: 0;
}
.vm-map:fullscreen :deep(.leaflet-container) {
  height: 100vh !important;
  border-radius: 0;
}
.vm-filter {
  position: absolute;
  top: 0.75em;
  left: 0.75em;
  right: 4em;
  z-index: 500;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5em;
  pointer-events: none;
}
.vm-tabs,
.vm-category {
  pointer-events: auto;
}
.vm-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em;
}
.vm-tab {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  background: #fff;
  padding: 0.65em 1.1em;
  font-size: 0.75em;
  font-weight: 700;
  color: #111827;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.14);
}
.vm-tab:hover {
  background: #f7f7f5;
}
.vm-tab.active {
  background: #111827;
  color: #fff;
}
.vm-tab:focus-visible {
  outline: 2px solid var(--vm-accent);
  outline-offset: 2px;
}
.vm-category {
  border: 0;
  border-radius: 999px;
  background-color: #fff;
  padding: 0.65em 2.2em 0.65em 1.1em;
  font-size: 0.75em;
  font-weight: 700;
  color: #111827;
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.14);
}
.vm-category:focus-visible {
  outline: 2px solid var(--vm-accent);
  outline-offset: 2px;
}
.vm-popup {
  position: absolute;
  z-index: 600;
  width: max-content;
  min-width: 11em;
  max-width: min(17em, calc(100% - 1em));
  transform: translate(-50%, calc(-100% - 1.4em));
  border-radius: 0.8em;
  background: #fff;
  padding: 0.8em 0.6em 0.6em;
  box-shadow: 0 6px 24px rgba(17, 24, 39, 0.16);
}
.vm-popup.below {
  transform: translate(-50%, 1.4em);
}
.vm-popup-type,
.vm-popup-title,
.vm-popup-sub {
  padding: 0 0.25em;
}
.vm-popup-type {
  font-size: 0.65em;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--vm-accent);
}
.vm-popup-title {
  margin-top: 0.2em;
  font-size: 0.95em;
  font-weight: 700;
  color: #111827;
}
.vm-popup-sub {
  margin-top: 0.1em;
  font-size: 0.72em;
  color: #6b7280;
}
.vm-popup-actions {
  display: flex;
  gap: 0.4em;
  margin-top: 0.75em;
}
.vm-primary,
.vm-secondary {
  flex: 1;
  border-radius: 999px;
  padding: 0.7em 1.1em;
  font-size: 0.75em;
  font-weight: 700;
  text-align: center;
  white-space: nowrap;
  text-decoration: none;
}
.vm-primary {
  background: var(--vm-accent);
  color: #fff;
}
.vm-primary:hover {
  filter: brightness(1.12);
}
.vm-secondary {
  background: color-mix(in srgb, var(--vm-accent) 10%, #fff);
  color: var(--vm-accent);
}
.vm-secondary:hover {
  background: color-mix(in srgb, var(--vm-accent) 16%, #fff);
  text-decoration: none;
}
.vm-primary:focus-visible,
.vm-secondary:focus-visible {
  outline: 2px solid #111827;
  outline-offset: 2px;
}
</style>
