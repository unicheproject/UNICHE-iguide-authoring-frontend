/*
 * The data of the Aegean Event page, shared by the phone and the web (D-148).
 */
import type { Bounds, CanvasMarker, LatLng } from "@/components/map/GeoMapCanvas.vue";
import { computed } from "vue";
import type { PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { cardImage, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { EVENT_COLOUR } from "./items";
import { previewStrings } from "@/components/preview/strings";

export type EventPageProps = {
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
};

export function useEventPage(props: EventPageProps) {
  const t = computed(() => previewStrings(props.language));
  const ctx = computed<PreviewContext>(() => ({ data: props.data, language: props.language, defaultLanguage: props.defaultLanguage, timeZone: props.timeZone }));
  const facts = computed(() => props.model.event ?? { occurrences: [], placeId: null, poiId: null, routeId: null });

  const hero = computed(() => {
    const b = props.model.blocks.find((x) => x.type === "hero");
    return b && b.type === "hero" ? b.image : null;
  });
  const textOf = (label: string): PreviewText => {
    const b = props.model.blocks.find((x) => x.type === "text" && x.label === label);
    return b && b.type === "text" ? b.value : null;
  };
  const summary = computed(() => textOf("Summary"));
  const description = computed(() => textOf("Description"));
  const locationText = computed(() => textOf("Location text"));
  const booking = computed(() => {
    const b = props.model.blocks.find((x) => x.type === "link");
    return b && b.type === "link" ? b : null;
  });
  const media = computed(() => props.model.blocks.filter((b) => b.type === "gallery" || b.type === "audio" || b.type === "video"));

  // Where it is held: its point of interest, else its place. ----------------------------------------------------------

  const poi = computed(() => (facts.value.poiId ? props.data.pois.find((p) => p.id === facts.value.poiId) ?? null : null));
  const placeId = computed(() => facts.value.placeId ?? poi.value?.placeId ?? null);
  const placeTitle = computed(() => (placeId.value ? titleOf(ctx.value, { type: "PLACE", id: placeId.value }) : null));
  const poiTitle = computed(() => (poi.value ? titleOf(ctx.value, { type: "POI", id: poi.value.id }) : null));
  const venue = computed(() => [poiTitle.value, placeTitle.value].filter(Boolean).join(", "));
  const at = computed<LatLng | null>(() => {
    if (poi.value && poi.value.latitude != null && poi.value.longitude != null) return [poi.value.latitude, poi.value.longitude];
    const p = placeId.value ? props.data.places.find((x) => x.id === placeId.value) : null;
    return p && p.latitude != null && p.longitude != null ? [p.latitude, p.longitude] : null;
  });
  const markers = computed<CanvasMarker[]>(() =>
    at.value
      ? [{ key: "event", lat: at.value[0], lng: at.value[1], label: "", title: poiTitle.value ?? placeTitle.value ?? "", kind: "event", colour: EVENT_COLOUR }]
      : [],
  );
  /** The venue with its surroundings, as in the design. */
  const frame = computed<Bounds | null>(() => (at.value ? [[at.value[0] - 0.03, at.value[1] - 0.05], [at.value[0] + 0.03, at.value[1] + 0.05]] : null));

  // The dates. ---------------------------------------------------------------------------------------------------------

  const zone = computed(() => props.timeZone ?? undefined);
  const locale = computed(() => props.language ?? undefined);
  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale.value, { timeZone: zone.value, ...o }).format(new Date(iso));
  const time = (iso: string) => fmt(iso, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dayKey = (iso: string) => fmt(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
  const sorted = computed(() => [...facts.value.occurrences].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)));
  /** The next date still to come, else the last one. */
  const next = computed(() => {
    const now = Date.now();
    return sorted.value.find((o) => Date.parse(o.endsAt ?? o.startsAt) >= now && o.status !== "CANCELLED") ?? sorted.value[sorted.value.length - 1] ?? null;
  });
  const card = computed(() => {
    const o = next.value;
    if (!o) return null;
    const end = o.endsAt
      ? dayKey(o.endsAt) === dayKey(o.startsAt)
        ? `${t.value.until} ${time(o.endsAt)}`
        : `${t.value.until} ${fmt(o.endsAt, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}, ${time(o.endsAt)}`
      : null;
    return {
      day: fmt(o.startsAt, { day: "numeric" }),
      month: fmt(o.startsAt, { month: "short" }).replace(".", "").toLocaleUpperCase(locale.value),
      year: fmt(o.startsAt, { year: "numeric" }),
      when: `${fmt(o.startsAt, { weekday: "short", day: "numeric", month: "long" })}, ${time(o.startsAt)}`,
      end,
      cancelled: o.status === "CANCELLED",
    };
  });
  const others = computed(() =>
    sorted.value
      .filter((o) => o !== next.value)
      .map((o) => ({
        key: o.startsAt,
        text: `${fmt(o.startsAt, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}, ${time(o.startsAt)}`,
        cancelled: o.status === "CANCELLED",
      })),
  );

  // See also: the place, point of interest and route it belongs to. ----------------------------------------------------

  const seeAlso = computed(() =>
    (
      [
        placeId.value ? { type: "PLACE", id: placeId.value } : null,
        facts.value.poiId ? { type: "POI", id: facts.value.poiId } : null,
        facts.value.routeId ? { type: "ROUTE", id: facts.value.routeId } : null,
      ].filter((x): x is PreviewTarget => !!x) as PreviewTarget[]
    ).map((target) => {
      const kind = target.type === "PLACE" ? t.value.place : target.type === "POI" ? t.value.poi : t.value.route;
      const parentId =
        target.type === "PLACE" ? props.data.places.find((p) => p.id === target.id)?.parentPlaceId : target.type === "POI" ? props.data.pois.find((p) => p.id === target.id)?.placeId : null;
      const parent = parentId ? titleOf(ctx.value, { type: "PLACE", id: parentId }) : null;
      return { target, title: titleOf(ctx.value, target), subtitle: [kind, parent].filter(Boolean).join(" · "), image: cardImage(ctx.value, target) };
    }),
  );
  return { t, ctx, facts, hero, textOf, summary, description, locationText, booking, media, poi, placeId, placeTitle, poiTitle, venue, at, markers, frame, zone, locale, fmt, time, dayKey, sorted, next, card, others, seeAlso };
}
