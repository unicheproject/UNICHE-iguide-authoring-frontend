/**
 * What a visitor map lists and draws (D-086), built the same way for the Map editor (from its form) and for Preview in
 * app (from the saved map): the placed points of interest and places, then the routes the map's visibility shows,
 * each with its Category for the visitor filter (`03` §7, `13` §2).
 */
import type { LatLng } from "@/components/map/GeoMapCanvas.vue";
import type { VisitorMapCategory, VisitorMapItem } from "@/components/map/VisitorMap.vue";
import { categoryName, categoryTree, type Category } from "@/platform/categories";
import type { PlaceableType } from "@/platform/maps";
import type { Poi } from "@/platform/pois";
import type { Route } from "@/platform/routes";

export interface MapSettings {
  showPois: boolean;
  showRoutes: boolean;
  hiddenCategoryIds: string[];
}

export interface MapPlacement {
  resourceType: PlaceableType;
  resourceId: string;
  lat: number;
  lng: number;
}

export interface MapSources {
  pois: Poi[];
  routes: Route[];
  categories: Category[];
  defaultLanguage: string | null;
  title: (type: PlaceableType | "ROUTE", id: string) => string;
  /**
   * The map's Place and the places inside it, when the map belongs to one. Routes have no Place of their own, so a
   * Place's map shows only the routes that pass through it: a stop on this map or in one of these places (D-132).
   * A map of no Place shows every route.
   */
  areaPlaceIds?: Set<string> | null;
}

/** A Place and every place inside it, at any depth. */
export function placeWithInside(placeId: string | null | undefined, places: { id: string; parentPlaceId: string | null }[]): Set<string> | null {
  if (!placeId) return null;
  const ids = new Set([placeId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of places) if (p.parentPlaceId && ids.has(p.parentPlaceId) && !ids.has(p.id)) (ids.add(p.id), (grew = true));
  }
  return ids;
}

function categoryOf(src: MapSources, type: PlaceableType | "ROUTE", id: string): Category | undefined {
  const categoryId = type === "POI" ? src.pois.find((p) => p.id === id)?.categoryId : type === "ROUTE" ? src.routes.find((r) => r.id === id)?.categoryId : null;
  return categoryId ? src.categories.find((c) => c.id === categoryId) : undefined;
}

/** Whether the map's visibility shows the item; Places always show. */
export function shownBySettings(settings: MapSettings, src: MapSources, type: PlaceableType | "ROUTE", id: string): boolean {
  if (type === "PLACE") return true;
  if (type === "POI" && !settings.showPois) return false;
  if (type === "ROUTE" && !settings.showRoutes) return false;
  const c = categoryOf(src, type, id);
  const hidden = new Set(settings.hiddenCategoryIds);
  return !c || (!hidden.has(c.id) && !(c.parentCategoryId && hidden.has(c.parentCategoryId)));
}

/** "2.4 km · 45 min", or whichever of the two is known. */
export function routeFacts(route: Route): string[] {
  const facts: string[] = [];
  if (route.distanceMeters !== null) facts.push(route.distanceMeters >= 1000 ? `${(route.distanceMeters / 1000).toFixed(1)} km` : `${route.distanceMeters} m`);
  if (route.estimatedDurationMinutes !== null) {
    const m = route.estimatedDurationMinutes;
    facts.push(m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);
  }
  return facts;
}

/**
 * The items, in list order. `withHidden` keeps what the visibility hides, marked muted, as the Map editor shows it;
 * the preview leaves it out, as visitors never see it.
 */
export function visitorMapItems(
  placements: MapPlacement[],
  settings: MapSettings,
  src: MapSources,
  options: { withHidden?: boolean; draggable?: boolean } = {},
): VisitorMapItem[] {
  const categoryIds = (type: PlaceableType | "ROUTE", id: string) => {
    const c = categoryOf(src, type, id);
    return c ? [c.id, ...(c.parentCategoryId ? [c.parentCategoryId] : [])] : [];
  };
  const withCategory = (parts: string[], type: PlaceableType | "ROUTE", id: string) => {
    const c = categoryOf(src, type, id);
    return [...parts, ...(c ? [categoryName(c, src.defaultLanguage)] : [])].join(" · ");
  };

  const placed = placements
    .filter((p) => !Number.isNaN(p.lat) && !Number.isNaN(p.lng))
    .map((p): VisitorMapItem => ({
      key: `${p.resourceType}:${p.resourceId}`,
      kind: p.resourceType === "POI" ? "poi" : "place",
      title: src.title(p.resourceType, p.resourceId),
      subtitle: p.resourceType === "POI" ? withCategory(["Point of interest"], "POI", p.resourceId) : "Place",
      typeLabel: p.resourceType === "POI" ? "Point of interest" : "Place",
      lat: p.lat,
      lng: p.lng,
      categoryIds: categoryIds(p.resourceType, p.resourceId),
      muted: !shownBySettings(settings, src, p.resourceType, p.resourceId),
      draggable: options.draggable,
    }))
    .filter((i) => options.withHidden || !i.muted);

  // A route is drawn through its stops' positions on this map, or else their own coordinates.
  const onMap = new Map(placements.filter((p) => p.resourceType === "POI").map((p) => [p.resourceId, [p.lat, p.lng] as LatLng]));
  const area = src.areaPlaceIds;
  const passesThrough = (route: Route) =>
    !area ||
    route.stops.some((s) => {
      if (onMap.has(s.poiId)) return true;
      const placeId = src.pois.find((p) => p.id === s.poiId)?.placeId;
      return !!placeId && area.has(placeId);
    });
  const routes = src.routes
    .filter((r) => r.status !== "ARCHIVED" && shownBySettings(settings, src, "ROUTE", r.id) && passesThrough(r))
    .map((route) => ({
      route,
      points: [...route.stops]
        .sort((a, b) => a.position - b.position)
        .flatMap((s): LatLng[] => {
          const at = onMap.get(s.poiId);
          if (at) return [at];
          const poi = src.pois.find((p) => p.id === s.poiId);
          return poi && poi.latitude !== null && poi.longitude !== null ? [[poi.latitude, poi.longitude]] : [];
        }),
    }))
    .filter((r) => r.points.length > 1)
    .map(({ route, points }): VisitorMapItem => ({
      key: `ROUTE:${route.id}`,
      kind: "route",
      title: src.title("ROUTE", route.id),
      subtitle: withCategory(["Route", ...routeFacts(route)], "ROUTE", route.id),
      typeLabel: "Route",
      lat: points[0][0],
      lng: points[0][1],
      points: route.loop && points.length > 2 ? [...points, points[0]] : points,
      categoryIds: categoryIds("ROUTE", route.id),
    }));

  return [...placed, ...routes];
}

/** The Categories a visitor can filter by: those of the shown types that the visibility leaves on. */
export function filterCategories(settings: MapSettings, categories: Category[], defaultLanguage: string | null): VisitorMapCategory[] {
  const hidden = new Set(settings.hiddenCategoryIds);
  return (["POI", "ROUTE"] as const)
    .filter((scope) => (scope === "POI" ? settings.showPois : settings.showRoutes))
    .flatMap((scope) => categoryTree(categories, scope).map(({ category }) => ({ category, scope })))
    .filter(({ category }) => !hidden.has(category.id) && !(category.parentCategoryId && hidden.has(category.parentCategoryId)))
    .map(({ category, scope }) => ({ id: category.id, name: categoryName(category, defaultLanguage), scope }));
}
