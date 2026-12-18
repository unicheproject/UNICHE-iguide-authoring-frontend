/*
 * What a Gallery House museum holds (D-149), from the saved content: the museum is an indoor Place (a BUILDING),
 * its floors the FLOOR places under it and its rooms the ROOM places inside it; its exhibits are the points of
 * interest in it, and its guides, routes and events those that point at them. The card lines the home shows are
 * worked out here, in the previewed language.
 */
import { placeWithInside } from "@/components/map/visitorMapItems";
import { previewStrings, type PreviewStrings } from "@/components/preview/strings";
import type { Guide } from "@/platform/guides";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { cardImage, summaryOf, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { categoryName } from "../aegean/content";

/** The museum the app opens on: the given Place when it is a building, else the first top-level building. */
export function museumOf(data: PreviewData, placeId: string | null | undefined): string | null {
  const given = placeId ? data.places.find((p) => p.id === placeId) : undefined;
  if (given?.type === "BUILDING") return given.id;
  const top = [...data.places]
    .filter((p) => p.type === "BUILDING" && !p.parentPlaceId)
    .sort((a, b) => a.sortOrder - b.sortOrder)[0];
  return top?.id ?? [...data.places].filter((p) => p.type === "BUILDING").sort((a, b) => a.sortOrder - b.sortOrder)[0]?.id ?? null;
}

/** "6 exhibits", "1 route", "1 event": what a guide points at, each counted once. */
export function guideIncludes(guide: Guide, t: PreviewStrings): string[] {
  const count = (type: string) => new Set(guide.blocks.filter((b) => b.resourceType === type && b.resourceId).map((b) => b.resourceId)).size;
  const [p, r, e] = [count("POI"), count("ROUTE"), count("EVENT")];
  return [p ? t.exhibitsN(p) : null, r ? t.routesN(r) : null, e ? t.eventsN(e) : null].filter((x): x is string => !!x);
}

/**
 * "Rooms 1–4", "Rooms 1 and 3" when the rooms are numbered alike ("Room 1", "Room 3"); otherwise their names.
 */
export function roomsLine(titles: string[], t: PreviewStrings): string | null {
  const unique = [...new Set(titles)];
  if (!unique.length) return null;
  if (unique.length === 1) return unique[0];
  const parts = unique.map((x) => /^(.*?)\s*(\d+)$/.exec(x));
  if (parts.every((m) => m && m[1] === parts[0]![1])) {
    const nums = parts.map((m) => Number(m![2])).sort((a, b) => a - b);
    const consecutive = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
    const text = consecutive ? `${nums[0]}–${nums[nums.length - 1]}` : `${nums.slice(0, -1).join(", ")} ${t.and} ${nums[nums.length - 1]}`;
    return `${t.roomsLabel} ${text}`;
  }
  return unique.join(", ");
}

export function museumContent(ctx: PreviewContext, museumId: string) {
  const d = ctx.data;
  const t = previewStrings(ctx.language);
  const lang = ctx.language ?? undefined;
  const zone = ctx.timeZone ?? undefined;
  const area = placeWithInside(museumId, d.places) ?? new Set<string>([museumId]);
  const inside = d.places.filter((p) => area.has(p.id) && p.id !== museumId);
  const floors = inside.filter((p) => p.type === "FLOOR").sort((a, b) => a.sortOrder - b.sortOrder);
  const rooms = inside.filter((p) => p.type === "ROOM");
  const pois = d.pois.filter((p) => p.placeId && area.has(p.placeId)).sort((a, b) => a.sortOrder - b.sortOrder);
  const poiIds = new Set(pois.map((p) => p.id));
  const routes = d.routes.filter((r) => r.stops.some((s) => poiIds.has(s.poiId))).sort((a, b) => a.sortOrder - b.sortOrder);
  const guides = d.guides
    .filter((g) => g.blocks.some((b) => b.resourceId && (poiIds.has(b.resourceId) || (b.resourceType === "PLACE" && area.has(b.resourceId)))))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const events = d.events.filter((e) => (e.placeId && area.has(e.placeId)) || (e.poiId && poiIds.has(e.poiId)));

  const title = (target: PreviewTarget) => titleOf(ctx, target);
  const category = (id: string | null | undefined) => categoryName(d, id, ctx.language, ctx.defaultLanguage);
  /** The room a place sits in: itself when it is one, else none. */
  const roomTitle = (placeId: string | null) => {
    const room = placeId ? d.places.find((p) => p.id === placeId && p.type === "ROOM") : undefined;
    return room ? title({ type: "PLACE", id: room.id }) : null;
  };
  const audio = new Set(d.assets.filter((a) => a.type === "AUDIO").map((a) => a.id));
  const hasAudio = (media: { assetId: string }[]) => media.some((m) => audio.has(m.assetId));

  const exhibits = pois.map((p) => {
    const target: PreviewTarget = { type: "POI", id: p.id };
    return {
      target,
      title: title(target),
      image: cardImage(ctx, target),
      line: [roomTitle(p.placeId), category(p.categoryId)].filter(Boolean).join(" · "),
      placeId: p.placeId,
      code: p.code ?? null,
      categoryId: p.categoryId ?? null,
      category: category(p.categoryId),
    };
  });

  const routeRows = routes.map((r) => {
    const target: PreviewTarget = { type: "ROUTE", id: r.id };
    const stops = [...r.stops].sort((a, b) => a.position - b.position).map((s) => d.pois.find((p) => p.id === s.poiId));
    const roomTitles = stops.map((p) => roomTitle(p?.placeId ?? null)).filter((x): x is string => !!x);
    return {
      target,
      title: title(target),
      image: cardImage(ctx, target),
      line: [t.exhibitsN(r.stops.length), r.estimatedDurationMinutes ? `${r.estimatedDurationMinutes}′` : null, roomsLine(roomTitles, t)].filter(Boolean).join(" · "),
      audio: hasAudio(r.media) || stops.some((p) => p && hasAudio(p.media)),
    };
  });

  const guideCards = guides.map((g) => {
    const target: PreviewTarget = { type: "GUIDE", id: g.id };
    return { target, title: title(target), image: cardImage(ctx, target), includes: guideIncludes(g, t), summary: summaryOf(ctx, target)?.text ?? null, minutes: g.estimatedReadingMinutes };
  });

  const now = Date.now();
  const eventRows = events
    .map((e) => {
      const sorted = [...e.occurrences].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      return { e, next: sorted.find((o) => Date.parse(o.startsAt) >= now) ?? sorted[sorted.length - 1] };
    })
    .sort((a, b) => (a.next ? Date.parse(a.next.startsAt) : Infinity) - (b.next ? Date.parse(b.next.startsAt) : Infinity))
    .map(({ e, next }) => {
      const target: PreviewTarget = { type: "EVENT", id: e.id };
      const at = next ? new Date(next.startsAt) : null;
      const where = e.poiId ? (roomTitle(d.pois.find((p) => p.id === e.poiId)?.placeId ?? null) ?? title({ type: "POI", id: e.poiId })) : (roomTitle(e.placeId) ?? (e.placeId ? title({ type: "PLACE", id: e.placeId }) : null));
      return {
        target,
        title: title(target),
        day: at ? new Intl.DateTimeFormat(lang, { day: "2-digit", timeZone: zone }).format(at) : "—",
        month: at ? new Intl.DateTimeFormat(lang, { month: "short", timeZone: zone }).format(at).replace(".", "").toLocaleUpperCase(lang) : "",
        line: [where, at ? new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(at) : null].filter(Boolean).join(" · "),
      };
    });

  return { floors, rooms, exhibits, routes: routeRows, guides: guideCards, events: eventRows };
}

/**
 * One floor on the Gallery House floor plan (D-150): its plan image and its rooms; the exhibits, routes and events
 * placed on it, in the plan's own coordinates (0 to 1 from the top left). Rooms come with how many exhibits they hold
 * and the Category most of them share, the design's "Room 1 · Figurines".
 */
export function floorPlanOf(ctx: PreviewContext, museumId: string, floorId: string) {
  const d = ctx.data;
  const t = previewStrings(ctx.language);
  const c = museumContent(ctx, museumId);
  const title = (target: PreviewTarget) => titleOf(ctx, target);
  const plan = d.floorPlans.find((f) => f.placeId === floorId) ?? null;
  const asset = plan ? d.assets.find((a) => a.id === plan.assetId) : undefined;
  const at = new Map((plan?.positions ?? []).map((p) => [`${p.resourceType}:${p.resourceId}`, { x: p.x, y: p.y }]));

  const inFloor = placeWithInside(floorId, d.places) ?? new Set<string>([floorId]);
  const rooms = d.places
    .filter((p) => p.type === "ROOM" && inFloor.has(p.id))
    .sort((a, b) => a.sortOrder - b.sortOrder || title({ type: "PLACE", id: a.id }).localeCompare(title({ type: "PLACE", id: b.id }), undefined, { numeric: true }))
    .map((room) => {
      const inRoom = placeWithInside(room.id, d.places) ?? new Set([room.id]);
      const pois = d.pois.filter((p) => p.placeId && inRoom.has(p.placeId));
      const tally = new Map<string, number>();
      for (const p of pois) if (p.categoryId) tally.set(p.categoryId, (tally.get(p.categoryId) ?? 0) + 1);
      const top = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      const name = title({ type: "PLACE", id: room.id });
      const theme = top ? categoryName(d, top, ctx.language, ctx.defaultLanguage) : null;
      return { id: room.id, name, label: [name, theme].filter(Boolean).join(" · "), count: pois.length, poiIds: new Set(pois.map((p) => p.id)), at: at.get(`PLACE:${room.id}`) ?? null };
    });

  const exhibits = c.exhibits
    .filter((e) => e.placeId && inFloor.has(e.placeId))
    .map((e) => {
      const poi = d.pois.find((p) => p.id === e.target.id);
      const audio = !!poi?.media.some((m) => d.assets.find((a) => a.id === m.assetId)?.type === "AUDIO");
      return { ...e, at: at.get(`POI:${e.target.id}`) ?? null, audio, roomId: rooms.find((r) => r.poiIds.has(e.target.id))?.id ?? null };
    });

  const routes = c.routes.flatMap((r) => {
    const route = d.routes.find((x) => x.id === r.target.id);
    const stops = [...(route?.stops ?? [])].sort((a, b) => a.position - b.position);
    const here = stops.filter((s) => exhibits.some((e) => e.target.id === s.poiId));
    if (!here.length) return [];
    const points = here.map((s) => at.get(`POI:${s.poiId}`)).filter((p): p is { x: number; y: number } => !!p);
    const roomNames = here.map((s) => rooms.find((x) => x.poiIds.has(s.poiId))?.name).filter((x): x is string => !!x);
    return [{ target: r.target, title: r.title, points, line: [t.exhibitsN(here.length), roomsLine(roomNames, t)].filter(Boolean).join(" · ") }];
  });

  const events = c.events.flatMap((ev) => {
    const e = d.events.find((x) => x.id === ev.target.id);
    if (!e) return [];
    // At a placed exhibit the diamond sits just beside its dot, so both show.
    const byExhibit = e.poiId ? at.get(`POI:${e.poiId}`) : undefined;
    const point = byExhibit ? { x: Math.min(0.97, byExhibit.x + 0.05), y: Math.max(0.03, byExhibit.y - 0.07) } : e.placeId ? at.get(`PLACE:${e.placeId}`) : undefined;
    const onFloor = (e.poiId && exhibits.some((x) => x.target.id === e.poiId)) || (e.placeId && inFloor.has(e.placeId));
    return onFloor ? [{ ...ev, at: point ?? null }] : [];
  });

  return {
    plan: plan && asset ? { url: asset.url, ratio: plan.width && plan.height ? plan.width / plan.height : asset.width && asset.height ? asset.width / asset.height : 4 / 3 } : null,
    rooms,
    exhibits,
    routes,
    events,
    /** "Rooms 1–2", under the floor's name. */
    roomsLabel: roomsLine(rooms.map((r) => r.name), t),
  };
}

/**
 * One guide on the Gallery House guide page (D-152): what it points at among the museum's routes, exhibits and
 * events, in its own order, with the same rows the home shows; and the floors its exhibits are on, each with its plan.
 */
export function guideContent(ctx: PreviewContext, museumId: string, guideId: string) {
  const d = ctx.data;
  const t = previewStrings(ctx.language);
  const c = museumContent(ctx, museumId);
  const guide = d.guides.find((g) => g.id === guideId);
  const card = c.guides.find((g) => g.target.id === guideId);
  const refs = (type: string) => (guide?.blocks ?? []).filter((b) => b.blockType === "REFERENCE" && b.resourceType === type).map((b) => b.resourceId);
  const pick = <T extends { target: PreviewTarget }>(rows: T[], type: string) =>
    refs(type).flatMap((id) => rows.filter((r) => r.target.id === id)).filter((r, i, all) => all.indexOf(r) === i);
  const exhibits = pick(c.exhibits, "POI");
  const ids = new Set(exhibits.map((e) => e.target.id));
  const floors = c.floors
    .map((f) => ({ id: f.id, label: titleOf(ctx, { type: "PLACE", id: f.id }), plan: floorPlanOf(ctx, museumId, f.id) }))
    .filter((f) => f.plan.exhibits.some((e) => ids.has(e.target.id)));
  const roomNames = floors.flatMap((f) => f.plan.rooms.filter((r) => [...r.poiIds].some((id) => ids.has(id))).map((r) => r.name));
  return {
    title: titleOf(ctx, { type: "GUIDE", id: guideId }),
    image: cardImage(ctx, { type: "GUIDE", id: guideId }),
    minutes: guide?.estimatedReadingMinutes ?? null,
    summary: summaryOf(ctx, { type: "GUIDE", id: guideId })?.text ?? null,
    includes: card?.includes ?? (guide ? guideIncludes(guide, t) : []),
    routes: pick(c.routes, "ROUTE"),
    exhibits,
    exhibitIds: ids,
    events: pick(c.events, "EVENT"),
    floors,
    roomsLabel: roomsLine(roomNames, t),
  };
}

/**
 * One exhibit on the Gallery House exhibit page (D-154): its museum row; its floor with the floor's plan; the next
 * stop after it on the first route that goes on from it; and the other exhibits in its room.
 */
export function exhibitContent(ctx: PreviewContext, museumId: string, poiId: string) {
  const d = ctx.data;
  const t = previewStrings(ctx.language);
  const c = museumContent(ctx, museumId);
  const row = c.exhibits.find((e) => e.target.id === poiId) ?? null;
  const floors = c.floors.length ? c.floors.map((f) => f.id) : [museumId];
  const floorId = floors.find((id) => floorPlanOf(ctx, museumId, id).exhibits.some((e) => e.target.id === poiId)) ?? null;
  const floor = floorId ? floorPlanOf(ctx, museumId, floorId) : null;
  const room = floor?.rooms.find((r) => r.poiIds.has(poiId)) ?? null;
  const floorTitle = floorId && floorId !== museumId ? titleOf(ctx, { type: "PLACE", id: floorId }) : null;

  let next: { route: string; target: PreviewTarget; title: string; image: string | null; line: string } | null = null;
  for (const r of [...d.routes].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const stops = [...r.stops].sort((a, b) => a.position - b.position);
    const i = stops.findIndex((s) => s.poiId === poiId);
    if (i < 0 || i === stops.length - 1) continue;
    const target: PreviewTarget = { type: "POI", id: stops[i + 1].poiId };
    const nextRoom = floorPlanRoomOf(ctx, museumId, floors, target.id);
    next = {
      route: titleOf(ctx, { type: "ROUTE", id: r.id }),
      target,
      title: titleOf(ctx, target),
      image: cardImage(ctx, target),
      line: [t.stopOf(i + 2, stops.length), nextRoom].filter(Boolean).join(" · "),
    };
    break;
  }

  return {
    row,
    floorId,
    floor,
    floorTitle,
    place: [row?.line, floorTitle].filter(Boolean).join(" · "),
    next,
    sameRoom: room ? c.exhibits.filter((e) => e.target.id !== poiId && room.poiIds.has(e.target.id)) : [],
  };
}

function floorPlanRoomOf(ctx: PreviewContext, museumId: string, floors: string[], poiId: string): string | null {
  for (const id of floors) {
    const r = floorPlanOf(ctx, museumId, id).rooms.find((x) => x.poiIds.has(poiId));
    if (r) return r.name;
  }
  return null;
}
