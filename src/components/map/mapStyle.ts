/**
 * The visitor-map look shared by every CMS map (DECISIONS.md D-086): pins with their name under them, dotted orange
 * routes, white rounded controls (zoom, recentre, fullscreen), and a legend of the kinds on the map. Marker HTML stays
 * in pixels, as map markers do everywhere (D-079); the classes it uses live in `style.css` under `.ig-`.
 */
import L from "leaflet";

export const PIN_COLOUR = "#4c1d8b";
export const ROUTE_COLOUR = "#D2542D";

/** An event pin is a diamond (D-141). */
export type PinKind = "poi" | "place" | "stop" | "event" | "drop";

export interface PinOptions {
  kind?: PinKind;
  /** Shown under the pin; for a numbered stop, the number goes inside it instead. */
  label?: string;
  number?: string;
  selected?: boolean;
  /** Placed but hidden from visitors by the map's visibility: grey, dashed rim, and a "⊘" badge (`14` §4). */
  muted?: boolean;
  /** Theme colour of the preview; the CMS purple otherwise. */
  colour?: string;
  /** The visitor app's look (owner design, D-142): plain dots without the inner dot, smaller event diamonds. */
  app?: boolean;
  /** Left out by the visitor's filters but kept in place, faint (the web map, D-148). */
  faded?: boolean;
}

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** A pin: a disc with a white ring and centre dot (a Place is hollow), its name underneath. */
export function pinIcon(options: PinOptions = {}): L.DivIcon {
  const kind = options.kind ?? "poi";
  const size = kind === "drop" ? 28 : options.app && kind !== "stop" ? (kind === "event" ? (options.selected ? 18 : 15) : options.selected ? 20 : 16) : kind === "stop" ? 24 : options.selected ? 26 : 20;
  const classes = ["ig-pin", `ig-pin--${kind}`, options.app ? "ig-pin--app" : "", options.selected ? "is-selected" : "", options.muted ? "is-muted" : "", options.faded ? "is-faded" : ""].filter(Boolean).join(" ");
  const inner =
    kind === "stop" ? `<span class="ig-pin__number">${escape(options.number ?? "")}</span>` : kind === "drop" ? '<span class="ig-pin__dot"></span>' : kind === "event" || options.app ? "" : '<span class="ig-pin__dot"></span>';
  const badge = options.muted ? '<span class="ig-pin__badge" aria-hidden="true">⊘</span>' : "";
  const label = options.label ? `<span class="ig-pin__label">${escape(options.label)}</span>` : "";
  return L.divIcon({
    className: "ig-pin-host",
    iconSize: [size, size],
    // A teardrop stands on its tip; every other pin is centred.
    iconAnchor: kind === "drop" ? [size / 2, size * 1.2] : [size / 2, size / 2],
    html: `<span class="${classes}" style="--ig-pin:${options.colour ?? PIN_COLOUR};width:${size}px;height:${size}px">${inner}${badge}</span>${label}`,
  });
}

/** The visitor app's route (owner design, D-142): a white edge under thick orange dashes; bolder while selected. */
export function appRouteLines(selected = false, faded = false): [L.PolylineOptions, L.PolylineOptions] {
  const weight = selected ? 6 : 4.5;
  const o = faded ? 0.15 : 1;
  return [
    { color: "#ffffff", weight: weight + 3, opacity: 0.95 * o, lineCap: "round", lineJoin: "round", interactive: false },
    { color: ROUTE_COLOUR, weight, opacity: o, dashArray: "8 7", lineCap: "round", lineJoin: "round", interactive: false },
  ];
}

/** Line options for a route: dotted orange, round caps; bolder while selected. */
export function routeLine(selected = false): L.PolylineOptions {
  return {
    color: ROUTE_COLOUR,
    weight: selected ? 5 : 3.5,
    opacity: selected ? 1 : 0.9,
    dashArray: selected ? "1 9" : "1 7",
    lineCap: "round",
    lineJoin: "round",
    interactive: false,
  };
}

const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  recentre: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  shrink: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
};
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

function button(parent: HTMLElement, label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const b = L.DomUtil.create("button", "ig-map-button", parent) as HTMLButtonElement;
  b.type = "button";
  b.setAttribute("aria-label", label);
  b.title = label;
  b.innerHTML = svg(icon);
  L.DomEvent.disableClickPropagation(b);
  L.DomEvent.on(b, "click", (e) => {
    L.DomEvent.preventDefault(e);
    onClick();
  });
  return b;
}

/**
 * The design's controls, top right: round white buttons with a soft shadow for zoom in, zoom out, and fullscreen, and
 * recentre as the one filled in the map's purple (D-088). `recentre` returns the map to where it opens; fullscreen enlarges `fullscreenTarget` (the map with its
 * overlays) and is left out where the browser has no Fullscreen API.
 */
export function addMapControls(map: L.Map, options: { recentre: () => void; fullscreenTarget?: () => HTMLElement | null }): L.Control {
  const Controls = L.Control.extend({
    onAdd() {
      const box = L.DomUtil.create("div", "ig-map-controls");
      const zoom = L.DomUtil.create("div", "ig-map-group", box);
      button(zoom, "Zoom in", ICONS.plus, () => map.zoomIn());
      button(zoom, "Zoom out", ICONS.minus, () => map.zoomOut());
      button(L.DomUtil.create("div", "ig-map-group", box), "Recentre the map", ICONS.recentre, options.recentre).classList.add("is-primary");
      const target = options.fullscreenTarget;
      if (target && document.fullscreenEnabled) {
        const full = button(L.DomUtil.create("div", "ig-map-group", box), "Full screen", ICONS.expand, () => {
          const el = target();
          if (!el) return;
          if (document.fullscreenElement) void document.exitFullscreen();
          else void el.requestFullscreen?.();
        });
        const sync = () => {
          const on = !!document.fullscreenElement;
          full.innerHTML = svg(on ? ICONS.shrink : ICONS.expand);
          full.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
          full.title = on ? "Exit full screen" : "Full screen";
          setTimeout(() => map.invalidateSize({ animate: false }), 50);
        };
        document.addEventListener("fullscreenchange", sync);
        map.on("unload", () => document.removeEventListener("fullscreenchange", sync));
      }
      L.DomEvent.disableScrollPropagation(box);
      return box;
    },
  });
  return new Controls({ position: "topright" }).addTo(map);
}

export interface LegendKinds {
  poi?: boolean;
  stop?: boolean;
  place?: boolean;
  route?: boolean;
  colour?: string;
}

/** The legend pill, bottom left, naming only the kinds on the map; returns an updater. */
export function addLegend(map: L.Map): (kinds: LegendKinds) => void {
  let box: HTMLElement | null = null;
  const Legend = L.Control.extend({
    onAdd() {
      box = L.DomUtil.create("div", "ig-map-legend");
      L.DomEvent.disableClickPropagation(box);
      return box;
    },
  });
  new Legend({ position: "bottomleft" }).addTo(map);
  return (kinds) => {
    if (!box) return;
    const colour = kinds.colour ?? PIN_COLOUR;
    const parts = [
      kinds.poi ? `<span class="ig-legend-item"><span class="ig-legend-dot" style="background:${colour}"></span>Point of interest</span>` : "",
      kinds.stop ? `<span class="ig-legend-item"><span class="ig-legend-dot" style="background:${colour}"></span>Stop</span>` : "",
      kinds.place ? `<span class="ig-legend-item"><span class="ig-legend-dot is-hollow" style="border-color:${colour}"></span>Place</span>` : "",
      kinds.route ? '<span class="ig-legend-item"><span class="ig-legend-route"></span>Route</span>' : "",
    ].filter(Boolean);
    box.innerHTML = parts.join("");
    box.hidden = parts.length === 0;
  };
}
