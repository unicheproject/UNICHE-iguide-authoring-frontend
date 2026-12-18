/*
 * What a place holds, as the kiosk shows it (D-141): one item per point of interest, route, guide and event, with its
 * card fields and where it sits on the map. The place page lists them; the map page filters and draws them.
 */
import type { LatLng } from "@/components/map/GeoMapCanvas.vue";
import type { PreviewTarget } from "@/workspace/preview";
import { cardImage, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { categoryName, guideIncludes, regionContent } from "./content";
import { previewStrings } from "@/components/preview/strings";

export type KioskKind = "poi" | "route" | "guide" | "event";

export interface KioskItem {
  key: string;
  kind: KioskKind;
  target: PreviewTarget;
  title: string;
  image: string | null;
  categoryId: string | null;
  /** "Beaches", "Route · 10.7 km · 6 stops", "Guide · 6 points", "22 Jun · Spianada". */
  subtitle: string;
  /** A pin; a route's first stop. */
  at: LatLng | null;
  /** A route's line through its stops. */
  points?: LatLng[];
}

/** The map colours of the network styles (owner design, D-142): points purple, events green; routes `ROUTE_COLOUR`. */
export const POI_COLOUR = "#4A1FA8";
export const EVENT_COLOUR = "#1F8A55";
/** A route's stops between its ends. */
export const STOP_COLOUR = "#5E5848";

export function kioskItems(ctx: PreviewContext, placeId: string): KioskItem[] {
  const t = previewStrings(ctx.language);
  const { data } = ctx;
  const c = regionContent(data, placeId);
  const category = (id: string | null) => categoryName(data, id, ctx.language, ctx.defaultLanguage);
  const poiAt = (id: string | null | undefined): LatLng | null => {
    const p = id ? data.pois.find((x) => x.id === id) : null;
    return p && p.latitude != null && p.longitude != null ? [p.latitude, p.longitude] : null;
  };
  const placeAt = (id: string | null | undefined): LatLng | null => {
    const p = id ? data.places.find((x) => x.id === id) : null;
    return p && p.latitude != null && p.longitude != null ? [p.latitude, p.longitude] : null;
  };
  const number = (n: number) => new Intl.NumberFormat(ctx.language ?? undefined, { maximumFractionDigits: 1 }).format(n);
  const item = (kind: KioskKind, target: PreviewTarget, rest: Omit<KioskItem, "key" | "kind" | "target" | "title" | "image">): KioskItem => ({
    key: `${target.type}:${target.id}`,
    kind,
    target,
    title: titleOf(ctx, target),
    image: cardImage(ctx, target),
    ...rest,
  });

  const pois = c.pois.map((p) => item("poi", { type: "POI", id: p.id }, { categoryId: p.categoryId, subtitle: category(p.categoryId) ?? "", at: poiAt(p.id) }));
  const routes = c.routes.map((r) => {
    const points = [...r.stops].sort((a, b) => a.position - b.position).map((s) => poiAt(s.poiId)).filter((x): x is LatLng => !!x);
    const subtitle = [
      t.route,
      r.distanceMeters !== null ? `${number(r.distanceMeters / 1000)} ${t.km}` : null,
      r.stops.length ? t.stopsCount(r.stops.length) : null,
    ].filter(Boolean).join(" · ");
    return item("route", { type: "ROUTE", id: r.id }, { categoryId: r.categoryId, subtitle, at: points[0] ?? null, points });
  });
  const guides = c.guides.map((g) => item("guide", { type: "GUIDE", id: g.id }, { categoryId: null, subtitle: [t.guide, ...guideIncludes(g, t)].join(" · "), at: null }));
  const now = Date.now();
  const events = c.events.map((e) => {
    const sorted = [...e.occurrences].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const next = sorted.find((o) => Date.parse(o.startsAt) >= now) ?? sorted[sorted.length - 1];
    const when = next
      ? new Intl.DateTimeFormat(ctx.language ?? undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ctx.timeZone ?? undefined }).format(new Date(next.startsAt))
      : null;
    const where = e.poiId ? titleOf(ctx, { type: "POI", id: e.poiId }) : e.placeId ? titleOf(ctx, { type: "PLACE", id: e.placeId }) : null;
    return {
      ...item("event", { type: "EVENT", id: e.id }, { categoryId: null, subtitle: [when, where].filter(Boolean).join(" · "), at: poiAt(e.poiId) ?? placeAt(e.placeId) }),
      sortKey: next ? Date.parse(next.startsAt) : Infinity,
    };
  });
  events.sort((a, b) => a.sortKey - b.sortKey);
  return [...pois, ...routes, ...guides, ...events.map(({ sortKey: _, ...rest }) => rest)];
}

/** The extent of some positions, at least a few streets wide; null without any. */
export function frameOf(points: LatLng[]): [[number, number], [number, number]] | null {
  if (!points.length) return null;
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const pad = (min: number, max: number): [number, number] => {
    const extra = Math.max(0.004 - (max - min), (max - min) * 0.08) / 2;
    return [min - extra, max + extra];
  };
  const [s, n] = pad(Math.min(...lats), Math.max(...lats));
  const [w, e] = pad(Math.min(...lngs), Math.max(...lngs));
  return [[s, w], [n, e]];
}
