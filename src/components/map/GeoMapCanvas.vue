<script setup lang="ts">
/**
 * A Leaflet map on the soft vector base map, as the CMS mockup draws maps (its `syncMaps`, `boundsEditor`, and
 * `maskOf`). In visitor view it shows the bounds as cropped: the outside is covered, and the map cannot be panned
 * past them or zoomed out further than they fill the canvas. While editing the bounds, a rectangle with corner
 * handles and a centre handle can be dragged, with the outside dimmed. Pins carry their name underneath (Route stops
 * their number), can be dragged and clicked, and routes are dotted orange lines under them; zoom, recentre and
 * fullscreen controls sit top right and a legend bottom left, as in the visitor-map design (D-086).
 */
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { addBasemap } from "@/components/map/basemap";
import { addLegend, addMapControls, appRouteLines, pinIcon, routeLine, type PinKind } from "@/components/map/mapStyle";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

export type LatLng = [number, number];
/** South-west and north-east corners. */
export type Bounds = [LatLng, LatLng];

export interface CanvasMarker {
  key: string;
  lat: number;
  lng: number;
  /** The number inside a Route stop's pin. */
  label: string;
  /** The name, shown under a point of interest's or place's pin and read out by assistive technology. */
  title: string;
  /** A point of interest by default; a Place pin is hollow, a Route stop is numbered. */
  kind?: PinKind;
  /** Whether the name shows under the pin; off where only a generic name is known. Default on. */
  showLabel?: boolean;
  draggable?: boolean;
  /** Muted markers are placed but hidden from visitors by the map's visibility. */
  muted?: boolean;
  selected?: boolean;
  /** Clicking the pin emits `markerClick` instead of nothing. */
  clickable?: boolean;
  /** This pin's colour instead of the map's, such as a route's start and end (D-140). */
  colour?: string;
  /** Left out by the visitor's filters but kept in place, faint (D-148). */
  faded?: boolean;
}

/** A route line; a selected one is drawn bolder. */
export interface CanvasRoute {
  key: string;
  points: LatLng[];
  selected?: boolean;
  faded?: boolean;
}

const props = withDefaults(
  defineProps<{
    view: { lat: number; lng: number; zoom: number };
    bounds: Bounds | null;
    editBounds?: boolean;
    /** Show only the area inside the bounds, as visitors see it. */
    limitToBounds?: boolean;
    /**
     * Show the whole bounds whatever the canvas size, instead of the saved initial view, whose zoom was chosen in
     * the editor's wider canvas: the visitor preview, drawn at phone, web, or kiosk width.
     */
    fitToBounds?: boolean;
    /** With `fitToBounds`, the area to fit instead of the bounds, such as the bounds plus every marker. */
    frame?: Bounds | null;
    /** The visitor app's look, for the preview (D-142): plain dots and dashed routes with a white edge. */
    app?: boolean;
    /** Room kept around the frame, in pixels, such as for a header or a sheet over the map. */
    framePadding?: { top: number; right: number; bottom: number; left: number } | null;
    markers?: CanvasMarker[];
    lines?: LatLng[][];
    routes?: CanvasRoute[];
    /** A location found by the map's search (D-090), marked with a dark pin and its name. */
    found?: { lat: number; lng: number; label: string } | null;
    /** Pin colour, such as the preview theme's primary. */
    colour?: string;
    /** What fullscreen enlarges: the map with its overlays; the canvas alone by default. */
    fullscreenEl?: HTMLElement | null;
    height?: string;
    /** Fit the bounds whenever this changes, such as a newly picked search result. */
    fitKey?: string | number;
    /** Accessible name of the map region. */
    label: string;
  }>(),
  { editBounds: false, limitToBounds: false, fitToBounds: false, frame: null, framePadding: null, app: false, markers: () => [], lines: () => [], routes: () => [], found: null, colour: undefined, fullscreenEl: null, height: "28.75rem", fitKey: "" },
);
const emit = defineEmits<{
  boundsChange: [bounds: Bounds];
  markerMove: [key: string, lat: number, lng: number];
  viewChange: [view: { lat: number; lng: number; zoom: number }];
  markerClick: [key: string];
  /** The map was clicked away from any pin. */
  mapClick: [];
  /** The map moved or zoomed, so overlays anchored to a point can follow it. */
  move: [];
}>();

const host = ref<HTMLDivElement | null>(null);
let map: L.Map | null = null;
let layer: L.LayerGroup | null = null;
let dragging = false;
let resizeObserver: ResizeObserver | null = null;
let updateLegend: ReturnType<typeof addLegend> | null = null;


onMounted(() => {
  if (!host.value) return;
  map = L.map(host.value, { zoomControl: false, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 120 });
  // The credits without Leaflet's own link, so they take one short line even on a phone-sized map.
  map.attributionControl?.setPrefix(false);
  addBasemap(map);
  addMapControls(map, { recentre, fullscreenTarget: () => props.fullscreenEl ?? host.value });
  updateLegend = addLegend(map);
  map.on("move zoom", () => emit("move"));
  map.on("click", () => emit("mapClick"));
  layer = L.layerGroup().addTo(map);
  // Keeps the view inside the area after a move or zoom, as Leaflet's setMaxBounds does, but without its animation.
  map.on("moveend", () => {
    if (map && cropped() && map.options.maxBounds) map.panInsideBounds(map.options.maxBounds, { animate: false });
  });
  map.setView([props.view.lat, props.view.lng], props.view.zoom);
  map.on("moveend", () => {
    if (!map) return;
    const c = map.getCenter();
    emit("viewChange", { lat: round(c.lat, 6), lng: round(c.lng, 6), zoom: Math.round(map.getZoom() * 100) / 100 });
  });
  redraw();
  applyLimits();
  fitIfAsked();
  // Leaflet measures its box once; the box changes when a panel opens, a preview surface changes, or a scaled
  // frame settles, so it measures again on every size change and, in the preview, fits the bounds again.
  resizeObserver = new ResizeObserver(() => {
    if (!map) return;
    map.invalidateSize({ animate: false });
    applyLimits();
    fitIfAsked();
  });
  resizeObserver.observe(host.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  map?.remove();
  map = null;
});

/** Back to where the map opens: its frame or bounds, or else its initial view. */
function recentre() {
  if (!map) return;
  const area = props.frame ?? props.bounds;
  if (area && !props.editBounds) map.fitBounds(L.latLngBounds(area), fitOptions());
  else map.setView([props.view.lat, props.view.lng], props.view.zoom);
}

function fitIfAsked() {
  const area = props.frame ?? props.bounds;
  if (map && props.fitToBounds && area && !props.editBounds) {
    map.fitBounds(L.latLngBounds(area), { ...fitOptions(), animate: false });
  }
}

function fitOptions(): L.FitBoundsOptions {
  const p = props.framePadding;
  if (p && props.frame) return { paddingTopLeft: [p.left, p.top], paddingBottomRight: [p.right, p.bottom] };
  return { padding: props.frame ? [28, 28] : [6, 6] };
}

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

const cropped = () => !!props.bounds && props.limitToBounds && !props.editBounds;

/**
 * Visitor view keeps the map within the bounds (D-087), and zoomed all the way out the whole area is in view (D-092):
 * the furthest out is the zoom at which the area fits the canvas, so an island is seen whole. Where the canvas and the
 * area differ in shape, the strip beyond the area is shown under a light veil and cannot be panned into. Editing the
 * bounds frees the map.
 */
function applyLimits() {
  if (!map) return;
  // Set without animation: Leaflet's own setMinZoom and setMaxBounds animate a zoom or pan into the new limits, which
  // raced the unanimated fit after a resize and left the vector base map shrunk mid-zoom, a small blank rectangle in
  // the middle of the map (seen in the editors' "Preview in app" on Web).
  if (props.bounds && cropped()) {
    const lb = L.latLngBounds(props.bounds);
    map.options.maxBounds = lb;
    map.options.maxBoundsViscosity = 1;
    // The zoom at which the whole area fits the canvas.
    const min = Math.max(0, map.getBoundsZoom(lb, false));
    map.options.minZoom = min;
    if (map.getZoom() < min) map.setZoom(min, { animate: false });
    map.panInsideBounds(lb, { animate: false });
  } else {
    map.options.maxBounds = undefined as unknown as L.LatLngBounds;
    map.options.minZoom = 0;
    map.options.maxBoundsViscosity = 0;
  }
  map.fire("zoomlevelschange");
}

function maskOf(b: Bounds, opacity: number, color = "#030712") {
  return L.polygon(
    [
      [
        [89, -179.9],
        [89, 179.9],
        [-89, 179.9],
        [-89, -179.9],
      ],
      [
        [b[0][0], b[0][1]],
        [b[1][0], b[0][1]],
        [b[1][0], b[1][1]],
        [b[0][0], b[1][1]],
      ],
    ],
    { stroke: false, fillColor: color, fillOpacity: opacity, interactive: false },
  );
}

/** The mockup's bounds editor: corner handles resize, the centre handle moves the whole area. */
function boundsEditor(target: L.LayerGroup, bounds: Bounds) {
  let sw: LatLng = [...bounds[0]];
  let ne: LatLng = [...bounds[1]];
  const mask = maskOf([sw, ne], 0.28).addTo(target);
  const rect = L.rectangle([sw, ne], { color: "#b05fd6", weight: 2, dashArray: "6 5", fill: false }).addTo(target);
  const handleIcon = (cursor: string) =>
    L.divIcon({
      className: "",
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      html: `<span style="display:block;width:14px;height:14px;background:#fff;border:2.5px solid #4c1d8b;border-radius:3px;box-shadow:0 1px 4px rgba(0,0,0,0.3);cursor:${cursor}"></span>`,
    });
  const moveIcon = L.divIcon({
    className: "",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: '<span title="Drag to move the area" style="width:26px;height:26px;border-radius:50%;background:#fff;border:2px solid #4c1d8b;color:#4c1d8b;font-size:14px;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,0.3);cursor:move">✥</span>',
  });
  const corners = (): LatLng[] => [
    [sw[0], sw[1]],
    [ne[0], sw[1]],
    [ne[0], ne[1]],
    [sw[0], ne[1]],
  ];
  const centre = (): LatLng => [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2];
  const cursors = ["nesw-resize", "nwse-resize", "nesw-resize", "nwse-resize"];
  const handles = corners().map((c, i) =>
    L.marker(c, { icon: handleIcon(cursors[i]), draggable: true, zIndexOffset: 1000, title: "Drag to resize bounds", keyboard: false }).addTo(target),
  );
  const mover = L.marker(centre(), { icon: moveIcon, draggable: true, zIndexOffset: 900, keyboard: false }).addTo(target);
  const refresh = (skip?: number | "m") => {
    rect.setBounds([sw, ne]);
    mask.setLatLngs([
      [
        [89, -179.9],
        [89, 179.9],
        [-89, 179.9],
        [-89, -179.9],
      ],
      [
        [sw[0], sw[1]],
        [ne[0], sw[1]],
        [ne[0], ne[1]],
        [sw[0], ne[1]],
      ],
    ]);
    corners().forEach((c, i) => {
      if (i !== skip) handles[i].setLatLng(c);
    });
    if (skip !== "m") mover.setLatLng(centre());
  };
  const opposite = [2, 3, 0, 1];
  const done = () => {
    refresh();
    dragging = false;
    emit("boundsChange", [
      [round(sw[0], 5), round(sw[1], 5)],
      [round(ne[0], 5), round(ne[1], 5)],
    ]);
  };
  handles.forEach((h, i) => {
    h.on("dragstart", () => (dragging = true));
    h.on("drag", (e) => {
      const p = (e.target as L.Marker).getLatLng();
      const o = corners()[opposite[i]];
      sw = [Math.min(p.lat, o[0]), Math.min(p.lng, o[1])];
      ne = [Math.max(p.lat, o[0]), Math.max(p.lng, o[1])];
      refresh(i);
    });
    h.on("dragend", done);
  });
  let start: { c: LatLng; sw: LatLng; ne: LatLng } | null = null;
  mover.on("dragstart", () => {
    dragging = true;
    start = { c: centre(), sw: [...sw], ne: [...ne] };
  });
  mover.on("drag", (e) => {
    if (!start) return;
    const p = (e.target as L.Marker).getLatLng();
    const dLat = p.lat - start.c[0];
    const dLng = p.lng - start.c[1];
    sw = [start.sw[0] + dLat, start.sw[1] + dLng];
    ne = [start.ne[0] + dLat, start.ne[1] + dLng];
    refresh("m");
  });
  mover.on("dragend", done);
}

function markerIcon(m: CanvasMarker) {
  const kind = m.kind ?? "poi";
  return pinIcon({
    kind,
    number: m.label,
    label: kind === "stop" || m.showLabel === false ? undefined : m.title,
    selected: m.selected,
    muted: m.muted,
    faded: m.faded,
    colour: m.colour ?? props.colour,
    app: props.app,
  });
}

function redraw() {
  if (!map || !layer || dragging) return;
  layer.clearLayers();
  if (props.bounds) {
    if (props.editBounds) boundsEditor(layer, props.bounds);
    // Limited, what lies beyond the area stays visible for context under a light veil.
    else if (props.limitToBounds) maskOf(props.bounds, 0.45, "#ffffff").addTo(layer);
    else maskOf(props.bounds, 0.12).addTo(layer);
  }
  const draw = (points: LatLng[], selected = false, faded = false) => {
    if (points.length < 2) return;
    if (props.app) for (const o of appRouteLines(selected, faded)) L.polyline(points, o).addTo(layer!);
    else L.polyline(points, routeLine(selected)).addTo(layer!);
  };
  for (const line of props.lines) draw(line);
  // A selected route last, so it lies over the others.
  for (const route of [...props.routes].sort((a, b) => Number(!!a.selected) - Number(!!b.selected))) draw(route.points, route.selected, route.faded);
  for (const m of props.markers) {
    if (Number.isNaN(m.lat) || Number.isNaN(m.lng)) continue;
    const name = m.muted ? `${m.title} (hidden from visitors)` : m.title;
    const marker = L.marker([m.lat, m.lng], {
      icon: markerIcon(m),
      draggable: !!m.draggable,
      title: name,
      alt: name,
      keyboard: !!m.clickable,
      zIndexOffset: m.selected ? 500 : 0,
    });
    if (m.clickable) {
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        emit("markerClick", m.key);
      });
      marker.on("keypress", (e) => {
        const key = (e as L.LeafletKeyboardEvent).originalEvent.key;
        if (key === "Enter" || key === " ") emit("markerClick", m.key);
      });
    }
    marker.on("dragstart", () => (dragging = true));
    marker.on("dragend", (e) => {
      dragging = false;
      const ll = (e.target as L.Marker).getLatLng();
      emit("markerMove", m.key, round(ll.lat, 6), round(ll.lng, 6));
    });
    marker.addTo(layer);
    if (m.clickable) marker.getElement()?.setAttribute("role", "button");
  }
  if (props.found) {
    L.marker([props.found.lat, props.found.lng], {
      icon: pinIcon({ label: props.found.label, selected: true, colour: "#111827" }),
      title: `Found: ${props.found.label}`,
      alt: `Found: ${props.found.label}`,
      keyboard: false,
      interactive: false,
      zIndexOffset: 1000,
    }).addTo(layer);
  }
  updateLegend?.({
    poi: props.markers.some((m) => (m.kind ?? "poi") === "poi"),
    stop: props.markers.some((m) => m.kind === "stop"),
    place: props.markers.some((m) => m.kind === "place"),
    route: props.lines.some((l) => l.length > 1) || props.routes.some((r) => r.points.length > 1),
    colour: props.colour,
  });
}

watch(() => [props.bounds, props.editBounds, props.markers, props.lines, props.routes, props.found, props.colour], redraw, { deep: true });
watch(() => [props.bounds, props.frame, props.editBounds, props.limitToBounds], () => {
  applyLimits();
  fitIfAsked();
}, { deep: true });
watch(
  () => props.fitKey,
  () => {
    if (map && props.bounds) map.fitBounds(L.latLngBounds(props.bounds), { padding: [36, 36] });
  },
);
/**
 * Starting to edit the bounds keeps the author's zoom; the map only jumps to the area when none of it is
 * on screen, so there is something to drag.
 */
watch(
  () => props.editBounds,
  (editing) => {
    if (!editing || !map || !props.bounds) return;
    const area = L.latLngBounds(props.bounds);
    if (!map.getBounds().intersects(area)) map.fitBounds(area, { padding: [40, 40], animate: false });
  },
);
/**
 * Follows view changes made outside the map, such as typed coordinates. The source is a string so the
 * watcher fires only when the numbers change: a parent passing an inline `view` object hands over a new
 * object on every render, and comparing arrays by identity reset the author's zoom each time.
 */
watch(
  () => `${props.view.lat},${props.view.lng},${props.view.zoom}`,
  () => {
    if (!map || props.fitToBounds) return;
    const c = map.getCenter();
    if (Math.abs(c.lat - props.view.lat) > 0.00006 || Math.abs(c.lng - props.view.lng) > 0.00006 || Math.abs(map.getZoom() - props.view.zoom) > 0.011) {
      map.setView([props.view.lat, props.view.lng], props.view.zoom, { animate: false });
    }
  },
);

defineExpose({
  /** The zoom at which the whole of the bounds fits this canvas, the furthest out visitors can go (D-092). */
  zoomFor(bounds: Bounds): number {
    return map ? Math.round(map.getBoundsZoom(L.latLngBounds(bounds), false) * 100) / 100 : 14;
  },
  currentView(): { lat: number; lng: number; zoom: number } | null {
    if (!map) return null;
    const c = map.getCenter();
    return { lat: round(c.lat, 6), lng: round(c.lng, 6), zoom: Math.round(map.getZoom() * 100) / 100 };
  },
  zoomBy(delta: number) {
    map?.setZoom(map.getZoom() + delta);
  },
  /** Where a point sits in the canvas, in pixels from its top left, for an overlay such as a popup. */
  pointOf(lat: number, lng: number): { x: number; y: number } | null {
    if (!map) return null;
    const p = map.latLngToContainerPoint([lat, lng]);
    return { x: p.x, y: p.y };
  },
  /** The area on screen, south-west and north-east corners. */
  viewBounds(): Bounds | null {
    if (!map) return null;
    const b = map.getBounds();
    return [
      [b.getSouth(), b.getWest()],
      [b.getNorth(), b.getEast()],
    ];
  },
  /** Centres a found location at street level, or closer if already there; the bounds still hold in the visitor view. */
  showPoint(lat: number, lng: number) {
    if (map) map.setView([lat, lng], Math.max(map.getZoom(), 15));
  },
  /** Brings a point into view without changing the zoom, leaving room above it for a popup. */
  reveal(lat: number, lng: number) {
    if (!map) return;
    const size = map.getSize();
    const p = map.latLngToContainerPoint([lat, lng]);
    const margin = 40;
    if (p.x < margin || p.x > size.x - margin || p.y < 170 || p.y > size.y - margin) map.panTo([lat, lng]);
  },
});
</script>

<template>
  <div ref="host" class="relative z-0 w-full overflow-hidden rounded-xl border bg-[#eef0ea]" :style="{ height }" role="region" :aria-label="label"></div>
</template>
