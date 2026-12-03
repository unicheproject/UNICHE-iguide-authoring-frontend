<script setup lang="ts">
/**
 * Where a Resource sits, on OpenStreetMap tiles: framed on the map of the area it belongs to (`area`, such as its
 * Place's Geographic Map) or else on every saved coordinate of the Project, with the other Resources as hollow dots
 * and this one as the pin. Clicking or dragging moves the pin and reports the new coordinates; the arrow keys nudge
 * it, so the picker also works without a pointer. Coordinates typed in the fields put the pin exactly there, and the
 * map moves when that spot is off-screen or under the attribution (DECISIONS.md D-077).
 */
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { addBasemap } from "@/components/map/basemap";
import { addMapControls, pinIcon as visitorPin } from "@/components/map/mapStyle";
import { parseDecimal } from "@/workspace/formFields";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

export interface GeoPoint {
  lat: number;
  lng: number;
  title?: string;
}

/** South-west and north-east corners. */
export type GeoArea = [[number, number], [number, number]];

const props = defineProps<{
  label: string;
  /** Current values of the coordinate fields; empty or unparseable means "no pin". */
  latitude: string;
  longitude: string;
  /** Other Resources shown as dots. */
  others: GeoPoint[];
  /** Points that frame the view when there is no `area`; they do not move while the author picks. */
  anchors: GeoPoint[];
  /** The area the Resource belongs to, outlined and framed. */
  area?: GeoArea | null;
  disabled?: boolean;
}>();
const emit = defineEmits<{ pick: [lat: string, lng: string] }>();

const DECIMALS = 5;
/** A nudge moves the pin by this share of the visible span. */
const NUDGE = 0.02;

const host = ref<HTMLDivElement | null>(null);
let map: L.Map | null = null;
let dotsLayer: L.LayerGroup | null = null;
let areaLayer: L.LayerGroup | null = null;
let pin: L.Marker | null = null;

function typed(): GeoPoint | null {
  const lat = parseDecimal(props.latitude);
  const lng = parseDecimal(props.longitude);
  if (!props.latitude.trim() || !props.longitude.trim() || Number.isNaN(lat) || Number.isNaN(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

const hasFrame = computed(() => !!props.area || props.anchors.length > 0 || props.others.length > 0 || !!typed());
const interactive = computed(() => !props.disabled && hasFrame.value);

const pick = (lat: number, lng: number) => emit("pick", lat.toFixed(DECIMALS), lng.toFixed(DECIMALS));

/** Room the attribution takes at the bottom of the map, so nothing that matters is framed under it. */
function attributionHeight(): number {
  return host.value?.querySelector<HTMLElement>(".leaflet-control-attribution")?.offsetHeight ?? 0;
}
const fitPadding = (edge: number) => ({ paddingTopLeft: [edge, edge] as L.PointTuple, paddingBottomRight: [edge, edge + attributionHeight()] as L.PointTuple });

/** Frames the area (with the saved pin if it lies outside it), else every known point, else the typed coordinates. */
function frame() {
  if (!map) return;
  if (props.area) {
    const bounds = L.latLngBounds(props.area);
    const own = typed();
    if (own) bounds.extend([own.lat, own.lng]);
    map.fitBounds(bounds, { ...fitPadding(8), animate: false });
    return;
  }
  const points = [...props.anchors, ...props.others];
  const own = typed();
  if (!points.length && own) points.push(own);
  if (!points.length) {
    map.setView([38.3, 23.8], 5, { animate: false });
    return;
  }
  map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), { ...fitPadding(24), maxZoom: 17, animate: false });
}

/**
 * Keeps the pin in sight: when it lies off-screen, or under the attribution, the map moves to show it together with
 * the area (or the current view), never zooming in. A pin already in sight leaves the view alone, so clicking and
 * dragging never shift the map under the pointer.
 */
function reveal() {
  if (!map) return;
  const at = typed();
  if (!at) return;
  const margin = 14;
  const point = map.latLngToContainerPoint([at.lat, at.lng]);
  const size = map.getSize();
  const inSight = point.x >= margin && point.x <= size.x - margin && point.y >= margin && point.y <= size.y - attributionHeight() - margin;
  if (inSight) return;
  const bounds = props.area ? L.latLngBounds(props.area) : L.latLngBounds(map.getBounds().getSouthWest(), map.getBounds().getNorthEast());
  bounds.extend([at.lat, at.lng]);
  map.fitBounds(bounds, { ...fitPadding(margin + 4), maxZoom: Math.max(map.getZoom(), 15) });
}

function drawArea() {
  if (!areaLayer) return;
  areaLayer.clearLayers();
  if (props.area) L.rectangle(props.area, { color: "#b05fd6", weight: 2, dashArray: "6 5", fill: false, interactive: false }).addTo(areaLayer);
}

function drawDots() {
  if (!dotsLayer) return;
  dotsLayer.clearLayers();
  for (const p of props.others) {
    const dot = L.circleMarker([p.lat, p.lng], { radius: 4, weight: 1.5, color: "#9ca3af", fillColor: "#fff", fillOpacity: 1, interactive: !!p.title });
    if (p.title) dot.bindTooltip(p.title);
    dot.addTo(dotsLayer);
  }
}

// The visitor-map pin (D-086), shown selected: it is the one being placed.
const pinIcon = visitorPin({ selected: true });

function drawPin() {
  if (!map) return;
  const at = typed();
  if (!at) {
    pin?.remove();
    pin = null;
    return;
  }
  if (!pin) {
    pin = L.marker([at.lat, at.lng], { icon: pinIcon, draggable: interactive.value, keyboard: false, zIndexOffset: 1000, title: "This point of interest" });
    pin.on("dragend", () => {
      const ll = pin!.getLatLng();
      pick(ll.lat, ll.lng);
    });
    pin.addTo(map);
  } else {
    pin.setLatLng([at.lat, at.lng]);
  }
  if (pin.dragging) {
    if (interactive.value) pin.dragging.enable();
    else pin.dragging.disable();
  }
}

onMounted(() => {
  if (!host.value) return;
  map = L.map(host.value, { keyboard: false, zoomControl: false, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 120 });
  map.attributionControl?.setPrefix(false);
  addBasemap(map);
  addMapControls(map, { recentre: () => frame(), fullscreenTarget: () => host.value });
  areaLayer = L.layerGroup().addTo(map);
  dotsLayer = L.layerGroup().addTo(map);
  map.on("click", (e: L.LeafletMouseEvent) => {
    if (interactive.value) pick(e.latlng.lat, e.latlng.lng);
  });
  frame();
  drawArea();
  drawDots();
  drawPin();
  // The attribution's height is known once the base map has added it; frame again so the area clears it.
  map.whenReady(() => setTimeout(frame, 0));
});

onBeforeUnmount(() => {
  map?.remove();
  map = null;
  pin = null;
});

// The frame follows the area and the saved points, never the pin the author is moving.
const frameKey = computed(() =>
  JSON.stringify([props.area ?? null, props.anchors.map((p) => [p.lat, p.lng]), props.others.map((p) => [p.lat, p.lng])]),
);
watch(frameKey, () => {
  frame();
  drawArea();
  drawDots();
});
watch(() => [props.latitude, props.longitude, props.disabled], () => {
  drawPin();
  reveal();
});

function onKeydown(event: KeyboardEvent) {
  if (!interactive.value || !map) return;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-NUDGE, 0],
    ArrowRight: [NUDGE, 0],
    ArrowUp: [0, NUDGE],
    ArrowDown: [0, -NUDGE],
  };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  const view = map.getBounds();
  const start = typed() ?? { lat: view.getCenter().lat, lng: view.getCenter().lng };
  pick(start.lat + move[1] * (view.getNorth() - view.getSouth()), start.lng + move[0] * (view.getEast() - view.getWest()));
}

const note = computed(() => {
  if (!hasFrame.value) return { text: "No coordinates in this Project yet. Type the first ones, or click the map to place it.", warn: true };
  if (props.disabled) return { text: "Read-only while the point of interest is not a draft.", warn: false };
  if (!typed()) return { text: "No coordinates yet. Click the map to place it, or type them.", warn: true };
  return { text: "Click the map or drag the pin to move it; the arrow keys nudge it.", warn: false };
});
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <span class="text-2xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">{{ label }}</span>
    <div
      ref="host"
      class="picker relative z-0 h-[16.25rem] overflow-hidden rounded-xl border-[1.5px] bg-[#eef0ea]"
      :class="interactive ? 'cursor-crosshair' : 'cursor-default'"
      :tabindex="interactive ? 0 : -1"
      role="group"
      :aria-label="`${label}: pin position. Arrow keys move the pin; the latitude and longitude fields set it exactly.`"
      @keydown="onKeydown"
    ></div>
    <span class="text-xs" :class="note.warn ? 'text-[#855400]' : 'text-muted-foreground'">{{ note.text }}</span>
  </div>
</template>

<style scoped>
.picker:focus-visible {
  outline: 2px solid #4c1d8b;
  outline-offset: 2px;
}
.picker.cursor-crosshair :deep(.leaflet-grab) {
  cursor: crosshair;
}
/* The credits stay readable but take one or two short lines, not a third of a narrow map. */
.picker :deep(.leaflet-control-attribution) {
  font-size: 0.625rem;
  line-height: 1.35;
  padding: 1px 0.375rem;
}
</style>
