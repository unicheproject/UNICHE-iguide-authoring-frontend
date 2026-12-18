import type { CanvasMarker } from "@/components/map/GeoMapCanvas.vue";
import { filterCategories, placeWithInside, visitorMapItems } from "@/components/map/visitorMapItems";
import { eventTitle } from "@/platform/events";
import type { CmsEvent } from "@/platform/events";
import { guideTitle, type Guide } from "@/platform/guides";
import type { GeoMap } from "@/platform/maps";
import { placeTitle, type Place } from "@/platform/places";
import { poiTitle, type Poi } from "@/platform/pois";
import { routeTitle, type Route } from "@/platform/routes";
import { placeTypeLabel } from "@/views/workspace/places/placeTree";
import type { PreviewData } from "./previewData";
import {
  guideStoryBlocks,
  heroBlock,
  mediaBlocks,
  previewLanguages,
  routeBlock,
  routeFacts,
  textBlocks,
  textIn,
  type PreviewBlock,
  type PreviewListItem,
  type PreviewModel,
  type PreviewTarget,
  type PreviewText,
  type RouteStopSource,
} from "./preview";

/*
 * Detail screens of the stand-in visitor app built from saved Resources (DECISIONS.md D-015). The editors'
 * own panels build the same screens from their live forms; links between Resources make the app navigable.
 */

export interface PreviewContext {
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  /** The Project timezone Event dates are shown in (`03` §15); the browser's when absent. */
  timeZone?: string | null;
}

function langs(ctx: PreviewContext) {
  return previewLanguages(ctx.data.languages, ctx.language, ctx.defaultLanguage);
}

/** A Resource's title as a list shows it: the previewed language, else the default, else the slug. */
export function titleOf(ctx: PreviewContext, target: PreviewTarget): string {
  const d = ctx.data;
  const lang = ctx.language;
  const own = <T extends { translations: Record<string, { title: string | null }> }>(r: T | undefined) =>
    (r && lang ? r.translations[lang]?.title?.trim() : "") || "";
  switch (target.type) {
    case "PLACE": {
      const p = d.places.find((x) => x.id === target.id);
      return p ? own(p) || placeTitle(p, null, ctx.defaultLanguage) : "Unavailable place";
    }
    case "POI": {
      const p = d.pois.find((x) => x.id === target.id);
      return p ? own(p) || poiTitle(p, ctx.defaultLanguage) : "Unavailable point of interest";
    }
    case "ROUTE": {
      const r = d.routes.find((x) => x.id === target.id);
      return r ? own(r) || routeTitle(r, ctx.defaultLanguage) : "Unavailable route";
    }
    case "GUIDE": {
      const g = d.guides.find((x) => x.id === target.id);
      return g ? own(g) || guideTitle(g, ctx.defaultLanguage) : "Unavailable guide";
    }
    case "EVENT": {
      const e = d.events.find((x) => x.id === target.id);
      return e ? own(e) || eventTitle(e, ctx.defaultLanguage) : "Unavailable event";
    }
  }
}

/** Whether a list or card shows the title in another language than the previewed one. */
export function titleMissing(ctx: PreviewContext, target: PreviewTarget): boolean {
  const d = ctx.data;
  const all: { id: string; translations: Record<string, { title: string | null }> }[] =
    target.type === "PLACE" ? d.places : target.type === "POI" ? d.pois : target.type === "ROUTE" ? d.routes
      : target.type === "GUIDE" ? d.guides : d.events;
  const r = all.find((x) => x.id === target.id);
  return !!r && !!ctx.language && !r.translations[ctx.language]?.title?.trim();
}

/** The summary a card shows, with the same fallback as the detail screen. */
export function summaryOf(ctx: PreviewContext, target: PreviewTarget): PreviewText {
  const d = ctx.data;
  const all: { id: string; translations: Record<string, { summary: string | null }> }[] =
    target.type === "PLACE" ? d.places : target.type === "POI" ? d.pois : target.type === "ROUTE" ? d.routes
      : target.type === "GUIDE" ? d.guides : d.events;
  const r = all.find((x) => x.id === target.id);
  return r ? textIn(r.translations, "summary", { active: ctx.language, fallback: ctx.defaultLanguage }) : null;
}

/** The hero image of a card, if the Resource has one in the previewed language or for all. */
export function cardImage(ctx: PreviewContext, target: PreviewTarget): string | null {
  const d = ctx.data;
  const r = target.type === "PLACE" ? d.places.find((x) => x.id === target.id)
    : target.type === "POI" ? d.pois.find((x) => x.id === target.id)
    : target.type === "ROUTE" ? d.routes.find((x) => x.id === target.id)
      : target.type === "GUIDE" ? d.guides.find((x) => x.id === target.id)
        : target.type === "EVENT" ? d.events.find((x) => x.id === target.id) : undefined;
  if (!r) return null;
  const hero = heroBlock(r.media, d.assets, { active: ctx.language, fallback: ctx.defaultLanguage })[0];
  return hero && hero.type === "hero" ? hero.image.url : null;
}

const linkItem = (ctx: PreviewContext, target: PreviewTarget, subtitle?: string): PreviewListItem => ({
  title: titleOf(ctx, target),
  subtitle,
  target,
});

export function mapBlock(ctx: PreviewContext, map: GeoMap): PreviewBlock {
  const markers: CanvasMarker[] = map.placements.map((p, i) => ({
    key: `${p.resourceType}:${p.resourceId}`,
    lat: p.latitude,
    lng: p.longitude,
    label: String(i + 1),
    title: titleOf(ctx, { type: p.resourceType === "POI" ? "POI" : "PLACE", id: p.resourceId }),
  }));
  const bounds =
    map.minLatitude !== null && map.minLongitude !== null && map.maxLatitude !== null && map.maxLongitude !== null
      ? ([[map.minLatitude, map.minLongitude], [map.maxLatitude, map.maxLongitude]] as [[number, number], [number, number]])
      : null;
  const items = visitorMapItems(
    map.placements.map((p) => ({ resourceType: p.resourceType, resourceId: p.resourceId, lat: p.latitude, lng: p.longitude })),
    map,
    {
      pois: ctx.data.pois,
      routes: ctx.data.routes,
      categories: ctx.data.categories,
      defaultLanguage: ctx.defaultLanguage,
      title: (type, id) => titleOf(ctx, { type, id }),
      areaPlaceIds: placeWithInside(map.placeId, ctx.data.places),
    },
  );
  return {
    type: "map",
    view: { lat: map.initialLatitude, lng: map.initialLongitude, zoom: map.initialZoom },
    bounds,
    markers,
    mapId: map.id,
    name: placeTitleFor(ctx, map),
    items,
    filterEnabled: map.visitorFilter,
    categories: filterCategories(map, ctx.data.categories, ctx.defaultLanguage),
  };
}

/** The map's heading: the title of the Place it belongs to, as visitors know it, or else the map's name. */
function placeTitleFor(ctx: PreviewContext, map: GeoMap): string {
  return map.placeId ? titleOf(ctx, { type: "PLACE", id: map.placeId }) : map.internalName;
}

function placeModel(ctx: PreviewContext, place: Place): PreviewModel {
  const { language, fallbackName, codes } = langs(ctx);
  const parent = place.parentPlaceId ? ctx.data.places.find((p) => p.id === place.parentPlaceId) : undefined;
  const blocks: PreviewBlock[] = [
    ...heroBlock(place.media, ctx.data.assets, codes),
    { type: "facts", items: [{ label: "", value: placeTypeLabel(place.type) }] },
    ...textBlocks(place.translations, [
      { key: "summary", label: "Summary" },
      { key: "description", label: "Description" },
      { key: "visitorInformation", label: "Visitor information", heading: "Visit" },
      { key: "accessibilityInformation", label: "Accessibility information", heading: "Accessibility" },
    ], codes),
  ];
  blocks.push(...mediaBlocks(place.media, ctx.data.assets, codes));
  const map = ctx.data.maps.find((m) => m.placeId === place.id);
  if (map) blocks.push(mapBlock(ctx, map));
  if (parent) blocks.push({ type: "list", heading: "Part of", items: [linkItem(ctx, { type: "PLACE", id: parent.id })] });
  const children = ctx.data.places.filter((p) => p.parentPlaceId === place.id);
  blocks.push({ type: "list", heading: "Places inside", items: children.map((c) => linkItem(ctx, { type: "PLACE", id: c.id })) });
  const pois = ctx.data.pois.filter((p) => p.placeId === place.id);
  blocks.push({ type: "list", heading: "Points of interest here", items: pois.map((p) => linkItem(ctx, { type: "POI", id: p.id })) });
  const events = ctx.data.events.filter((e) => e.placeId === place.id);
  blocks.push({ type: "list", heading: "Events", items: events.map((e) => linkItem(ctx, { type: "EVENT", id: e.id })) });
  return { kindLabel: "Place", placeId: place.id, target: { type: "PLACE", id: place.id }, language, fallbackName, title: textIn(place.translations, "title", codes), blocks };
}

function poiModel(ctx: PreviewContext, poi: Poi): PreviewModel {
  const { language, fallbackName, codes } = langs(ctx);
  const facts = [
    ...(poi.code ? [{ label: "No.", value: poi.code }] : []),
    ...(poi.estimatedVisitMinutes ? [{ label: "Visit", value: `${poi.estimatedVisitMinutes} min` }] : []),
  ];
  const blocks: PreviewBlock[] = [
    ...heroBlock(poi.media, ctx.data.assets, codes),
    { type: "facts", items: facts },
    ...textBlocks(poi.translations, [
      { key: "summary", label: "Summary" },
      { key: "description", label: "Description" },
      { key: "instructions", label: "Instructions", heading: "When you are there" },
      { key: "accessibilityInformation", label: "Accessibility information", heading: "Accessibility" },
    ], codes),
    ...mediaBlocks(poi.media, ctx.data.assets, codes),
  ];
  if (poi.placeId && ctx.data.places.some((p) => p.id === poi.placeId)) {
    blocks.push({ type: "list", heading: "Where", items: [linkItem(ctx, { type: "PLACE", id: poi.placeId })] });
  }
  const routes = ctx.data.routes.filter((r) => r.stops.some((s) => s.poiId === poi.id));
  blocks.push({ type: "list", heading: "On these routes", items: routes.map((r) => linkItem(ctx, { type: "ROUTE", id: r.id })) });
  const where = { placeId: poi.placeId ?? null, categoryId: poi.categoryId ?? null, lat: poi.latitude ?? null, lng: poi.longitude ?? null };
  return { kindLabel: "Point of interest", target: { type: "POI", id: poi.id }, poi: where, language, fallbackName, title: textIn(poi.translations, "title", codes), blocks };
}

function routeModel(ctx: PreviewContext, route: Route): PreviewModel {
  const { language, fallbackName, codes } = langs(ctx);
  const stops = [...route.stops].sort((a, b) => a.position - b.position).map((stop): RouteStopSource => {
    const override = ctx.language ? stop.translations[ctx.language]?.titleOverride?.trim() : "";
    const poi = ctx.data.pois.find((p) => p.id === stop.poiId);
    return {
      title: override || titleOf(ctx, { type: "POI", id: stop.poiId }),
      note: ctx.language ? stop.translations[ctx.language]?.description ?? undefined : undefined,
      poi,
      navigable: !!poi,
    };
  });
  // The route screen of D-101: chips, summary, then the map and stops, then the longer texts.
  const blocks: PreviewBlock[] = [
    ...heroBlock(route.media, ctx.data.assets, codes),
    routeFacts({ type: route.type, distanceMeters: route.distanceMeters, durationMinutes: route.estimatedDurationMinutes,
      difficulty: route.difficulty, mode: route.mode, loop: route.loop, stops: stops.length }, ctx.language),
    ...textBlocks(route.translations, [{ key: "summary", label: "Summary" }], codes),
    routeBlock(stops, ctx.data.assets, codes, route.loop, route.type === "INDOOR"),
    ...textBlocks(route.translations, [
      { key: "description", label: "Description" },
      { key: "instructions", label: "Instructions", heading: "Before you start" },
    ], codes),
    ...mediaBlocks(route.media, ctx.data.assets, codes),
  ];
  return { kindLabel: "Route", routeId: route.id, target: { type: "ROUTE", id: route.id }, language, fallbackName, title: textIn(route.translations, "title", codes), blocks };
}

const GUIDE_TARGETS: Record<string, PreviewTarget["type"] | undefined> = {
  POI: "POI",
  ROUTE: "ROUTE",
  PLACE: "PLACE",
  EVENT: "EVENT",
};

function guideModel(ctx: PreviewContext, guide: Guide): PreviewModel {
  const { language, fallbackName, codes } = langs(ctx);
  const blocks: PreviewBlock[] = [
    ...heroBlock(guide.media, ctx.data.assets, codes),
    { type: "facts", items: guide.estimatedReadingMinutes ? [{ label: "Reading", value: `${guide.estimatedReadingMinutes} min` }] : [] },
    ...textBlocks(guide.translations, [{ key: "summary", label: "Summary" }], codes),
    ...guideStoryBlocks(guide.blocks, ctx.data.assets, codes, (block) => {
      const type = block.resourceType ? GUIDE_TARGETS[block.resourceType] : undefined;
      return type && block.resourceId ? linkItem(ctx, { type, id: block.resourceId }) : null;
    }),
    ...mediaBlocks(guide.media, ctx.data.assets, codes),
  ];
  return { kindLabel: "Guide", target: { type: "GUIDE", id: guide.id }, language, fallbackName, title: textIn(guide.translations, "title", codes), blocks };
}

function eventModel(ctx: PreviewContext, event: CmsEvent): PreviewModel {
  const { language, fallbackName, codes } = langs(ctx);
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(ctx.language ?? undefined, { dateStyle: "medium", timeStyle: "short", timeZone: ctx.timeZone ?? undefined });
  const links: PreviewListItem[] = [
    ...(event.placeId ? [linkItem(ctx, { type: "PLACE", id: event.placeId })] : []),
    ...(event.poiId ? [linkItem(ctx, { type: "POI", id: event.poiId })] : []),
    ...(event.routeId ? [linkItem(ctx, { type: "ROUTE", id: event.routeId })] : []),
  ];
  const blocks: PreviewBlock[] = [
    ...heroBlock(event.media, ctx.data.assets, codes),
    ...textBlocks(event.translations, [
      { key: "summary", label: "Summary" },
      { key: "locationText", label: "Location text", heading: "Where" },
      { key: "description", label: "Description" },
    ], codes),
    {
      type: "list",
      heading: "Dates",
      items: event.occurrences.map((o) => ({
        title: o.endsAt ? `${fmt(o.startsAt)} – ${fmt(o.endsAt)}` : fmt(o.startsAt),
        subtitle: o.status === "CANCELLED" ? "Cancelled" : undefined,
        muted: o.status === "CANCELLED",
      })),
    },
    ...(event.bookingUrl ? [{ type: "link" as const, label: "Book", url: event.bookingUrl }] : []),
    { type: "list", heading: "See also", items: links },
    ...mediaBlocks(event.media, ctx.data.assets, codes),
  ];
  const facts = {
    occurrences: event.occurrences.map((o) => ({ startsAt: o.startsAt, endsAt: o.endsAt, status: o.status })),
    placeId: event.placeId ?? null,
    poiId: event.poiId ?? null,
    routeId: event.routeId ?? null,
  };
  return { kindLabel: "Event", target: { type: "EVENT", id: event.id }, event: facts, language, fallbackName, title: textIn(event.translations, "title", codes), blocks };
}

/** The detail screen of a Resource the visitor can reach, or null when it is not shown in this mode. */
export function modelFor(ctx: PreviewContext, target: PreviewTarget): PreviewModel | null {
  const d = ctx.data;
  switch (target.type) {
    case "PLACE": {
      const r = d.places.find((x) => x.id === target.id);
      return r ? placeModel(ctx, r) : null;
    }
    case "POI": {
      const r = d.pois.find((x) => x.id === target.id);
      return r ? poiModel(ctx, r) : null;
    }
    case "ROUTE": {
      const r = d.routes.find((x) => x.id === target.id);
      return r ? routeModel(ctx, r) : null;
    }
    case "GUIDE": {
      const r = d.guides.find((x) => x.id === target.id);
      return r ? guideModel(ctx, r) : null;
    }
    case "EVENT": {
      const r = d.events.find((x) => x.id === target.id);
      return r ? eventModel(ctx, r) : null;
    }
  }
}
