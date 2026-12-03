/**
 * The base map under every CMS map: the OpenMapTiles "Positron" style, served without a key by OpenFreeMap and
 * drawn as vector tiles by MapLibre GL inside Leaflet (DECISIONS.md D-064), recoloured to the visitor-map design's
 * soft palette as it loads (D-086): pale land, sage parks and woods, light blue water, white roads, grey labels, so
 * the pins and routes on top stay the strongest marks. Where WebGL is not available the map falls back to the public
 * OpenStreetMap raster tiles, so it still shows. Prototyping only, as the OpenStreetMap tiles were (`09` §22).
 */
import L from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre 6 parses tiles in a worker loaded from a file of its own, which Vite has to bundle and serve.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

setWorkerUrl(workerUrl);

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

/** The design's base map colours. */
export const BASEMAP = {
  land: "#eef0ea",
  green: "#dde8d5",
  water: "#cfe1ec",
  waterLine: "#b9d2e2",
  road: "#ffffff",
  casing: "#e3dfd5",
  minorRoad: "#f8f7f3",
  building: "#e6e7e1",
  label: "#6b7280",
  waterLabel: "#5b7d96",
} as const;

/** Paint overrides by layer id; layers not listed keep Positron's own greys. */
const PAINT: Record<string, Record<string, unknown>> = {
  background: { "background-color": BASEMAP.land },
  park: { "fill-color": BASEMAP.green },
  landcover_wood: { "fill-color": BASEMAP.green },
  landuse_residential: { "fill-color": BASEMAP.land },
  water: { "fill-color": BASEMAP.water },
  waterway: { "line-color": BASEMAP.waterLine },
  building: { "fill-color": BASEMAP.building, "fill-outline-color": BASEMAP.building },
  road_area_pier: { "fill-color": BASEMAP.land },
  road_pier: { "line-color": BASEMAP.land },
  highway_path: { "line-color": BASEMAP.minorRoad },
  highway_minor: { "line-color": BASEMAP.road },
  highway_major_casing: { "line-color": BASEMAP.casing },
  highway_major_inner: { "line-color": BASEMAP.road },
  highway_motorway_casing: { "line-color": BASEMAP.casing },
  highway_motorway_bridge_casing: { "line-color": BASEMAP.casing },
  tunnel_motorway_casing: { "line-color": BASEMAP.casing },
  water_name_point_label: { "text-color": BASEMAP.waterLabel },
  water_name_line_label: { "text-color": BASEMAP.waterLabel },
  waterway_line_label: { "text-color": BASEMAP.waterLabel },
};

/**
 * Base-map labels that would compete with the pins' own names, as the design shows none of them: villages, hamlets,
 * and road names. Towns, cities and water names stay, for orientation.
 */
const HIDDEN = new Set(["label_village", "label_other", "highway-name-path", "highway-name-minor", "highway-name-major"]);

/** Place, road, and country names in one quiet grey, so they never compete with the map's own pin labels. */
function recolour(_previous: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  return {
    ...next,
    layers: next.layers.map((layer) => {
      const paint = { ...(("paint" in layer ? layer.paint : {}) as Record<string, unknown>), ...(PAINT[layer.id] ?? {}) };
      if (layer.type === "symbol" && !PAINT[layer.id]) {
        paint["text-color"] = BASEMAP.label;
        paint["text-halo-color"] = "rgba(255,255,255,0.85)";
      }
      const layout = HIDDEN.has(layer.id) ? { ...(("layout" in layer ? layer.layout : {}) as Record<string, unknown>), visibility: "none" } : undefined;
      return { ...layer, paint, ...(layout ? { layout } : {}) } as typeof layer;
    }),
  };
}
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · ' +
  '© <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · ' +
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

const FALLBACK_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const FALLBACK_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Adds the base map to a Leaflet map, below its markers, lines and areas. */
export function addBasemap(map: L.Map): void {
  // The vector style is drawn up to street level; without a tile layer Leaflet would allow any zoom.
  map.setMaxZoom(19);
  if (webglAvailable()) {
    try {
      maplibreGL({ style: STYLE_URL, attributionControl: false, transformStyle: recolour } as Parameters<typeof maplibreGL>[0]).addTo(map);
      map.attributionControl?.addAttribution(ATTRIBUTION);
      return;
    } catch {
      // Fall through to the raster tiles.
    }
  }
  L.tileLayer(FALLBACK_TILES, { maxZoom: 19, attribution: FALLBACK_ATTRIBUTION }).addTo(map);
}
