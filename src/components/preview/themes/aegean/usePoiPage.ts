/*
 * The data of the Aegean Poi page, shared by the phone and the web (D-148).
 */
import type { Bounds, CanvasMarker, LatLng } from "@/components/map/GeoMapCanvas.vue";
import { computed, ref } from "vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { cardImage, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { POI_COLOUR } from "./items";

export type PoiPageProps = {
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
};

export function usePoiPage(props: PoiPageProps) {
  const t = computed(() => previewStrings(props.language));
  const ctx = computed<PreviewContext>(() => ({ data: props.data, language: props.language, defaultLanguage: props.defaultLanguage, timeZone: props.timeZone }));
  const poiId = computed(() => props.model.target?.id ?? null);
  const where = computed(() => props.model.poi ?? { placeId: null, categoryId: null, lat: null, lng: null });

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
  /** "When you are there" and Accessibility, after the rest. */
  const moreTexts = computed(() =>
    props.model.blocks.flatMap((b) => (b.type === "text" && (b.label === "Instructions" || b.label === "Accessibility information") && b.value ? [b] : [])),
  );
  const photos = computed(() => props.model.blocks.flatMap((b) => (b.type === "gallery" ? b.images : [])));
  /** The photo open full screen, or null. */
  const viewing = ref<number | null>(null);
  const media = computed(() => props.model.blocks.filter((b) => b.type === "audio" || b.type === "video"));

  // Its place: "Nymfes, North Corfu". ----------------------------------------------------------------------------------

  const place = computed(() => (where.value.placeId ? props.data.places.find((p) => p.id === where.value.placeId) ?? null : null));
  const placeTitle = computed(() => (place.value ? titleOf(ctx.value, { type: "PLACE", id: place.value.id }) : null));
  const parentTitle = computed(() => (place.value?.parentPlaceId ? titleOf(ctx.value, { type: "PLACE", id: place.value.parentPlaceId }) : null));
  const placeLine = computed(() => [placeTitle.value, parentTitle.value].filter(Boolean).join(", "));
  const placeRow = computed(() => {
    if (!place.value) return null;
    const target: PreviewTarget = { type: "PLACE", id: place.value.id };
    return { target, title: placeTitle.value ?? "", subtitle: [t.value.place, parentTitle.value].filter(Boolean).join(" · "), image: cardImage(ctx.value, target) };
  });

  // The routes it is a stop on. ----------------------------------------------------------------------------------------

  const number = (n: number) => new Intl.NumberFormat(props.language ?? undefined, { maximumFractionDigits: 1 }).format(n);
  const routes = computed(() =>
    props.data.routes.flatMap((r) => {
      const stops = [...r.stops].sort((a, b) => a.position - b.position);
      const index = stops.findIndex((s) => s.poiId === poiId.value);
      if (index < 0) return [];
      const target: PreviewTarget = { type: "ROUTE", id: r.id };
      const title = titleOf(ctx.value, target);
      return [
        {
          target,
          title,
          stop: index + 1,
          image: cardImage(ctx.value, target),
          subtitle: [t.value.route, r.distanceMeters != null ? `${number(r.distanceMeters / 1000)} ${t.value.km}` : null, t.value.stopOfShort(index + 1, stops.length)]
            .filter(Boolean)
            .join(" · "),
        },
      ];
    }),
  );
  const firstRoute = computed(() => routes.value[0] ?? null);

  // The map: the point alone. ---------------------------------------------------------------------

  const at = computed<LatLng | null>(() => (where.value.lat != null && where.value.lng != null ? [where.value.lat, where.value.lng] : null));
  const markers = computed<CanvasMarker[]>(() =>
    at.value ? [{ key: "poi", lat: at.value[0], lng: at.value[1], label: "", title: props.model.title?.text ?? "", kind: "drop", colour: POI_COLOUR }] : [],
  );
  /** The point with its surroundings, as in the design. */
  const frame = computed<Bounds | null>(() => (at.value ? [[at.value[0] - 0.02, at.value[1] - 0.035], [at.value[0] + 0.02, at.value[1] + 0.035]] : null));
  return { t, ctx, poiId, where, hero, textOf, summary, description, moreTexts, photos, viewing, media, place, placeTitle, parentTitle, placeLine, placeRow, number, routes, firstRoute, at, markers, frame };
}
