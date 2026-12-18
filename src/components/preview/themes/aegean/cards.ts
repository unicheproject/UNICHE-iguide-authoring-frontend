/*
 * The cards of what a region holds, for the Aegean web pages (D-148): its points of interest, routes, guides and
 * events with the fields their cards show, the events soonest first. From the saved content, as the region's lists
 * (D-138).
 */
import type { PreviewTarget } from "@/workspace/preview";
import { cardImage, summaryOf, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { previewStrings } from "@/components/preview/strings";
import { categoryName, guideIncludes, regionContent } from "./content";

export interface RegionCard {
  target: PreviewTarget;
  title: string;
  image: string | null;
  summary: string | null;
}
export interface PoiCard extends RegionCard {
  categoryId: string | null;
  category: string | null;
}
export interface RouteCard extends RegionCard {
  categoryId: string | null;
  category: string | null;
  km: string | null;
  stops: string | null;
}
export interface GuideCard extends RegionCard {
  includes: string[];
}
export interface EventCard extends RegionCard {
  day: string | null;
  month: string | null;
  time: string | null;
  where: string | null;
}

export function regionCards(ctx: PreviewContext, placeId: string) {
  const t = previewStrings(ctx.language);
  const c = regionContent(ctx.data, placeId);
  const lang = ctx.language ?? undefined;
  const zone = ctx.timeZone ?? undefined;
  const category = (id: string | null) => categoryName(ctx.data, id, ctx.language, ctx.defaultLanguage);
  const number = (n: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(n);
  const card = (target: PreviewTarget): RegionCard => ({
    target,
    title: titleOf(ctx, target),
    image: cardImage(ctx, target),
    summary: summaryOf(ctx, target)?.text ?? null,
  });

  const pois: PoiCard[] = c.pois.map((p) => ({ ...card({ type: "POI", id: p.id }), categoryId: p.categoryId, category: category(p.categoryId) }));
  const routes: RouteCard[] = c.routes.map((r) => ({
    ...card({ type: "ROUTE", id: r.id }),
    categoryId: r.categoryId,
    category: category(r.categoryId),
    km: r.distanceMeters != null ? `${number(r.distanceMeters / 1000)} ${t.km}` : null,
    stops: r.stops.length ? t.stopsCount(r.stops.length) : null,
  }));
  const guides: GuideCard[] = c.guides.map((g) => ({ ...card({ type: "GUIDE", id: g.id }), includes: guideIncludes(g, t) }));
  const now = Date.now();
  const events: EventCard[] = c.events
    .map((e) => {
      const sorted = [...e.occurrences].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      return { e, next: sorted.find((o) => Date.parse(o.startsAt) >= now) ?? sorted[sorted.length - 1] };
    })
    .sort((a, b) => (a.next ? Date.parse(a.next.startsAt) : Infinity) - (b.next ? Date.parse(b.next.startsAt) : Infinity))
    .map(({ e, next }) => {
      const at = next ? new Date(next.startsAt) : null;
      return {
        ...card({ type: "EVENT", id: e.id }),
        day: at ? new Intl.DateTimeFormat(lang, { day: "2-digit", timeZone: zone }).format(at) : null,
        month: at ? new Intl.DateTimeFormat(lang, { month: "short", timeZone: zone }).format(at).replace(".", "").toLocaleUpperCase(lang) : null,
        time: at ? new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(at) : null,
        where: e.poiId ? titleOf(ctx, { type: "POI", id: e.poiId }) : e.placeId ? titleOf(ctx, { type: "PLACE", id: e.placeId }) : null,
      };
    });
  return { pois, routes, guides, events };
}

/** The Categories of some cards, in the order they first appear, each with how many it holds. */
export function categoriesOf(cards: { categoryId: string | null; category: string | null }[]) {
  const seen = new Map<string, { id: string; name: string; n: number }>();
  for (const c of cards) {
    if (!c.categoryId || !c.category) continue;
    const entry = seen.get(c.categoryId) ?? { id: c.categoryId, name: c.category, n: 0 };
    entry.n++;
    seen.set(c.categoryId, entry);
  }
  return [...seen.values()];
}

/** The place something sits in: a point's or event's place, a route's first stop's, a guide's first point's or place's. */
export function placeOf(ctx: PreviewContext, target: PreviewTarget): string | null {
  const d = ctx.data;
  const poiPlace = (id: string | null | undefined) => (id ? (d.pois.find((p) => p.id === id)?.placeId ?? null) : null);
  switch (target.type) {
    case "PLACE":
      return target.id;
    case "POI":
      return poiPlace(target.id);
    case "EVENT": {
      const e = d.events.find((x) => x.id === target.id);
      return e?.placeId ?? poiPlace(e?.poiId);
    }
    case "ROUTE": {
      const r = d.routes.find((x) => x.id === target.id);
      const first = r ? [...r.stops].sort((a, b) => a.position - b.position)[0] : null;
      return poiPlace(first?.poiId);
    }
    case "GUIDE": {
      const g = d.guides.find((x) => x.id === target.id);
      for (const b of g?.blocks ?? []) {
        if (b.resourceType === "PLACE" && b.resourceId) return b.resourceId;
        const p = b.resourceType === "POI" ? poiPlace(b.resourceId) : null;
        if (p) return p;
      }
      return null;
    }
    default:
      return null;
  }
}

/**
 * The breadcrumb of a web page (D-148): the app, then the places from the top down to the one it sits in (a place's
 * own page stops at its parent).
 */
export function crumbsOf(ctx: PreviewContext, target: PreviewTarget, appName: string): { label: string; target: PreviewTarget | "home" }[] {
  const start = target.type === "PLACE" ? (ctx.data.places.find((p) => p.id === target.id)?.parentPlaceId ?? null) : placeOf(ctx, target);
  const trail: { label: string; target: PreviewTarget }[] = [];
  const seen = new Set<string>();
  for (let id = start; id && !seen.has(id); ) {
    seen.add(id);
    trail.unshift({ label: titleOf(ctx, { type: "PLACE", id }), target: { type: "PLACE", id } });
    id = ctx.data.places.find((p) => p.id === id)?.parentPlaceId ?? null;
  }
  return [{ label: appName, target: "home" }, ...trail];
}
