/*
 * The data of the Aegean Route page, shared by the phone and the web (D-148).
 */
import type { Bounds, CanvasMarker, LatLng } from "@/components/map/GeoMapCanvas.vue";
import { computed } from "vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import type { PreviewModel, PreviewRouteStop } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { categoryName, guideIncludes } from "./content";
import { previewStrings } from "@/components/preview/strings";

export type RoutePageProps = {
  model: PreviewModel;
  routeId: string;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
};

export function useRoutePage(props: RoutePageProps) {
  const t = computed(() => previewStrings(props.language));
  const ctx = computed<PreviewContext>(() => ({
    data: props.data,
    language: props.language,
    defaultLanguage: props.defaultLanguage,
    timeZone: props.timeZone,
  }));

  // The Route's own parts, from the model. -----------------------------------------------------------------------------

  const hero = computed(() => {
    const b = props.model.blocks.find((x) => x.type === "hero");
    return b && b.type === "hero" ? b.image : null;
  });
  const routeBlock = computed(() => {
    const b = props.model.blocks.find((x) => x.type === "route");
    return b && b.type === "route" ? b : null;
  });
  const stops = computed<PreviewRouteStop[]>(() => routeBlock.value?.stops ?? []);
  const facts = computed(() => {
    const b = props.model.blocks.find((x) => x.type === "facts");
    return b && b.type === "facts" ? b.items : [];
  });
  const factOf = (...icons: string[]) => facts.value.find((f) => f.icon && icons.includes(f.icon))?.value ?? null;
  const textOf = (label: string) => {
    const b = props.model.blocks.find((x) => x.type === "text" && x.label === label);
    return b && b.type === "text" ? b.value : null;
  };
  /** About: the description, else the summary. */
  const about = computed(() => textOf("Description") ?? textOf("Summary"));
  const moreTexts = computed(() => props.model.blocks.filter((b) => b.type === "text" && b.label === "Instructions" && b.value));
  const photos = computed(() => props.model.blocks.flatMap((b) => (b.type === "gallery" ? b.images : [])));

  // From the saved content: its Category, its place, the guides that include it. ---------------------------------------

  const route = computed(() => props.data.routes.find((r) => r.id === props.routeId) ?? null);
  const poiOf = (s: PreviewRouteStop) => (s.target ? props.data.pois.find((p) => p.id === s.target!.id) : undefined);
  /** Where the route is: the place of its first stop. */
  const placeTitle = computed(() => {
    const placeId = stops.value.map(poiOf).find((p) => p?.placeId)?.placeId;
    return placeId ? titleOf(ctx.value, { type: "PLACE", id: placeId }) : null;
  });
  const category = computed(() => categoryName(props.data, route.value?.categoryId, props.language, props.defaultLanguage));
  const guides = computed(() =>
    props.data.guides
      .filter((g) => g.blocks.some((b) => b.resourceType === "ROUTE" && b.resourceId === props.routeId))
      .map((g) => ({ target: { type: "GUIDE" as const, id: g.id }, title: titleOf(ctx.value, { type: "GUIDE", id: g.id }), includes: guideIncludes(g, t.value) })),
  );

  const stats = computed(() =>
    [
      { value: factOf("distance"), label: t.value.distance, tone: "var(--t-secondary)" },
      { value: stops.value.length ? String(stops.value.length) : null, label: t.value.stopsLabel, tone: "var(--t-accent)" },
      { value: factOf("outdoor", "indoor"), label: t.value.typeLabel, tone: "var(--t-text)" },
      { value: category.value, label: t.value.categoryLabel, tone: "var(--t-text)" },
    ].filter((s): s is { value: string; label: string; tone: string } => !!s.value),
  );

  // Stops: the first and the last lettered, in the route colour. ---------------------------------------------------------

  const last = computed(() => stops.value.length - 1);
  const ends = computed(() => stops.value.length > 1 && !routeBlock.value?.loop);
  const badge = (i: number) => (ends.value && i === 0 ? t.value.startLetter : ends.value && i === last.value ? t.value.endLetter : String(i + 1));
  const isEnd = (i: number) => ends.value && (i === 0 || i === last.value);
  const stopRows = computed(() =>
    stops.value.map((s, i) => ({
      stop: s,
      badge: badge(i),
      end: isEnd(i),
      subtitle: [
        ends.value && i === 0 ? t.value.startStop : ends.value && i === last.value ? t.value.endStop : t.value.stopN(i + 1),
        categoryName(props.data, poiOf(s)?.categoryId, props.language, props.defaultLanguage),
      ]
        .filter(Boolean)
        .join(" · "),
    })),
  );

  // The map: the line and its pins; a glance at the top, the whole of it on demand. ----------------------------------

  const placed = computed(() => stops.value.map((s, i) => ({ s, i })).filter((x) => x.s.lat !== null && x.s.lng !== null));
  const showMap = computed(() => !routeBlock.value?.indoor && placed.value.length > 0);
  const markers = computed<CanvasMarker[]>(() =>
    placed.value.map(({ s, i }) => ({
      key: String(i),
      lat: s.lat!,
      lng: s.lng!,
      label: badge(i),
      title: `${i + 1}. ${s.title}`,
      kind: "stop" as const,
      showLabel: false,
      clickable: true,
      colour: isEnd(i) ? ROUTE_COLOUR : undefined,
    })),
  );
  const lines = computed<LatLng[][]>(() => {
    const path: LatLng[] = placed.value.map(({ s }) => [s.lat!, s.lng!]);
    if (routeBlock.value?.loop && path.length > 2) path.push(path[0]);
    return path.length > 1 ? [path] : [];
  });
  const frame = computed<Bounds | null>(() => {
    if (!placed.value.length) return null;
    const lats = placed.value.map(({ s }) => s.lat!);
    const lngs = placed.value.map(({ s }) => s.lng!);
    const pad = (min: number, max: number): [number, number] => {
      const extra = Math.max(0, 0.004 - (max - min)) / 2;
      return [min - extra, max + extra];
    };
    const [s, n] = pad(Math.min(...lats), Math.max(...lats));
    const [w, e] = pad(Math.min(...lngs), Math.max(...lngs));
    return [[s, w], [n, e]];
  });
  /** The glance at the top: room above the line for the header's buttons, below it for the sheet's edge. */
  const view = computed(() => {
    const first = placed.value[0]?.s;
    return first ? { lat: first.lat!, lng: first.lng!, zoom: 13 } : { lat: 0, lng: 0, zoom: 2 };
  });
  return { t, ctx, hero, routeBlock, stops, facts, factOf, textOf, about, moreTexts, photos, route, poiOf, placeTitle, category, guides, stats, last, ends, badge, isEnd, stopRows, placed, showMap, markers, lines, frame, view };
}
