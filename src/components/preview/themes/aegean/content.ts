/*
 * What the "Several sites in one app" screens (D-138) work out from the saved content, shared by the region and the
 * route screens: names in the previewed language, what a guide brings together, and the headings of the longer texts.
 */
import { placeWithInside } from "@/components/map/visitorMapItems";
import type { Guide } from "@/platform/guides";
import type { PreviewData } from "@/workspace/previewData";
import type { PreviewStrings } from "@/components/preview/strings";

/** A Category's name in the previewed language, else the default one. */
export function categoryName(data: PreviewData, id: string | null | undefined, language: string | null, defaultLanguage: string | null): string | null {
  const c = id ? data.categories.find((x) => x.id === id) : null;
  if (!c) return null;
  return (language && c.translations[language]?.name) || (defaultLanguage && c.translations[defaultLanguage]?.name) || null;
}

/** What a guide points at, counted once each: "6 points", "1 route", "1 event". */
export function guideIncludes(guide: Guide, t: PreviewStrings): string[] {
  const count = (type: string) => new Set(guide.blocks.filter((b) => b.resourceType === type && b.resourceId).map((b) => b.resourceId)).size;
  const [p, r, e] = [count("POI"), count("ROUTE"), count("EVENT")];
  return [p ? t.poisN(p) : null, r ? t.routesN(r) : null, e ? t.eventsN(e) : null].filter((x): x is string => !!x);
}

/**
 * A section's heading in the previewed language: the model names its sections in English, by field ("Visitor
 * information") or by heading ("Before you start", "Dates").
 */
export function textHeading(label: string, t: PreviewStrings): string {
  const known: Record<string, string> = {
    "Visitor information": t.visit,
    "Accessibility information": t.accessibility,
    Instructions: t.beforeStart,
    Description: t.about,
    Visit: t.visit,
    Accessibility: t.accessibility,
    "Before you start": t.beforeStart,
    "When you are there": t.whenThere,
    Where: t.where,
    Dates: t.dates,
    "See also": t.seeAlso,
    "Part of": t.partOf,
    "Places inside": t.places,
    "Points of interest here": t.poisLong,
    Events: t.events,
    "On these routes": t.routes,
    "Audio narration": t.audio,
    Video: t.video,
  };
  return known[label] ?? label;
}

/**
 * What a region holds, from the saved content: the points of interest of the Place and every place inside it, the
 * routes with a stop among them (D-132), the guides with a block pointing at one of them or at a place of the region,
 * and the events of those places. Phone and kiosk count alike (D-138, D-141).
 */
export function regionContent(data: PreviewData, placeId: string) {
  const area = placeWithInside(placeId, data.places) ?? new Set<string>();
  const pois = data.pois.filter((p) => p.placeId && area.has(p.placeId));
  const poiIds = new Set(pois.map((p) => p.id));
  const routes = data.routes.filter((r) => r.stops.some((s) => poiIds.has(s.poiId)));
  const guides = data.guides.filter((g) =>
    g.blocks.some((b) => b.resourceId && (poiIds.has(b.resourceId) || (b.resourceType === "PLACE" && area.has(b.resourceId)))),
  );
  const events = data.events.filter((e) => e.placeId && area.has(e.placeId));
  return { area, pois, poiIds, routes, guides, events };
}

/**
 * The places a kiosk starts from (D-141): the top-level places, and while exactly one of them has places inside,
 * the places inside it (a network of islands under one sea).
 */
export function regionsOf(data: PreviewData): PreviewData["places"] {
  const childrenOf = (id: string | null) => data.places.filter((p) => p.parentPlaceId === id);
  let level = childrenOf(null);
  for (let depth = 0; depth < 4 && level.length === 1 && childrenOf(level[0].id).length; depth++) level = childrenOf(level[0].id);
  return level;
}

/** The other places beside one: the places under the same parent, or the kiosk's regions for a top-level place. */
export function siblingsOf(data: PreviewData, placeId: string): PreviewData["places"] {
  const place = data.places.find((p) => p.id === placeId);
  return place?.parentPlaceId ? data.places.filter((p) => p.parentPlaceId === place.parentPlaceId) : regionsOf(data);
}
