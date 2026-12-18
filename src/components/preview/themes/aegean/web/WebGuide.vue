<script setup lang="ts">
/*
 * A guide on the web with the Aegean theme (D-148, in the look of "Κέρκυρα — web"): the breadcrumb, the title with
 * "Guide" and what it includes, the photos; then its story and blocks on the left, as the app draws them, and beside
 * them a map of its points and routes and what it refers to, each opening its page.
 */
import { computed, ref } from "vue";
import { BookOpen, CalendarDays, ChevronRight, MapPin, Route as RouteIcon } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker, type CanvasRoute, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import { cardImage, type PreviewContext } from "@/workspace/previewModels";
import { crumbsOf } from "../cards";
import { guideIncludes } from "../content";
import { EVENT_COLOUR, POI_COLOUR, frameOf } from "../items";
import PhotoViewer from "../PhotoViewer.vue";
import WebHead from "./WebHead.vue";
import WebPhotos from "./WebPhotos.vue";
import "./web.css";

const props = defineProps<{ model: PreviewModel; ctx: PreviewContext; appName: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: [] }>();

const t = computed(() => previewStrings(props.ctx.language));
const guide = computed(() => (props.model.target ? (props.ctx.data.guides.find((g) => g.id === props.model.target!.id) ?? null) : null));
const crumbs = computed(() => (props.model.target ? crumbsOf(props.ctx, props.model.target, props.appName) : []));
const includes = computed(() => (guide.value ? guideIncludes(guide.value, t.value) : []));

const photos = computed(() => props.model.blocks.flatMap((b) => (b.type === "hero" ? [b.image] : b.type === "gallery" ? b.images : [])));
/** The story and the rest, without the photos at the top and the reading time. */
const body = computed(() => ({
  ...props.model,
  title: null,
  blocks: props.model.blocks.filter((b) => b.type !== "hero" && b.type !== "gallery" && !(b.type === "facts" && !b.items.length)),
}));
const viewing = ref<number | null>(null);

/** What the guide refers to, once each, in its order. */
const refs = computed(() => {
  const seen = new Set<string>();
  return props.model.blocks.flatMap((b) => {
    const item = b.type === "reference" ? b.item : null;
    if (!item?.target || seen.has(`${item.target.type}:${item.target.id}`)) return [];
    seen.add(`${item.target.type}:${item.target.id}`);
    return [{ ...item, target: item.target, image: cardImage(props.ctx, item.target) }];
  });
});
const ICON = { POI: MapPin, PLACE: MapPin, ROUTE: RouteIcon, EVENT: CalendarDays, GUIDE: BookOpen } as const;

const markers = computed<CanvasMarker[]>(() =>
  refs.value.flatMap((r) => {
    const d = props.ctx.data;
    const at =
      r.target.type === "POI"
        ? d.pois.find((p) => p.id === r.target.id)
        : r.target.type === "PLACE"
          ? d.places.find((p) => p.id === r.target.id)
          : r.target.type === "EVENT"
            ? (() => {
                const e = d.events.find((x) => x.id === r.target.id);
                return e?.poiId ? d.pois.find((p) => p.id === e.poiId) : e?.placeId ? d.places.find((p) => p.id === e.placeId) : undefined;
              })()
            : undefined;
    if (!at || at.latitude == null || at.longitude == null) return [];
    return [
      {
        key: `${r.target.type}:${r.target.id}`,
        lat: at.latitude,
        lng: at.longitude,
        label: "",
        title: r.title,
        kind: r.target.type === "EVENT" ? ("event" as const) : r.target.type === "PLACE" ? ("place" as const) : ("poi" as const),
        showLabel: false,
        clickable: true,
        colour: r.target.type === "EVENT" ? EVENT_COLOUR : POI_COLOUR,
      },
    ];
  }),
);
const routes = computed<CanvasRoute[]>(() =>
  refs.value.flatMap((r) => {
    if (r.target.type !== "ROUTE") return [];
    const route = props.ctx.data.routes.find((x) => x.id === r.target.id);
    const points = [...(route?.stops ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((s) => props.ctx.data.pois.find((p) => p.id === s.poiId))
      .filter((p) => p && p.latitude != null && p.longitude != null)
      .map((p) => [p!.latitude!, p!.longitude!] as LatLng);
    return points.length > 1 ? [{ key: `ROUTE:${r.target.id}`, points }] : [];
  }),
);
const points = computed<LatLng[]>(() => [...markers.value.map((m) => [m.lat, m.lng] as LatLng), ...routes.value.flatMap((r) => r.points)]);
const frame = computed(() => frameOf(points.value));
const view = computed(() => (points.value[0] ? { lat: points.value[0][0], lng: points.value[0][1], zoom: 11 } : { lat: 0, lng: 0, zoom: 2 }));
function openKey(key: string) {
  const r = refs.value.find((x) => `${x.target.type}:${x.target.id}` === key);
  if (r) emit("open", r.target);
}
</script>

<template>
  <article class="pb-[3em]">
    <div class="aw-page">
      <WebHead :crumbs="crumbs" :title="model.title?.text ?? ''" :missing="model.title?.missing" :eyebrow="t.guide" @open="emit('open', $event)" @home="emit('home')">
        <template #below>
          <div v-if="includes.length" class="mt-[0.7em] flex flex-wrap items-center gap-[0.4em]">
            <span class="text-[0.75em] font-bold text-[var(--t-muted)]">{{ t.includes }}</span>
            <span v-for="x in includes" :key="x" class="aw-chip">{{ x }}</span>
          </div>
        </template>
      </WebHead>

      <WebPhotos :photos="photos" :language="ctx.language" class="mt-[1.4em]" @view="viewing = $event" />

      <div class="mt-[2em] grid grid-cols-[minmax(0,1fr)_24em] items-start gap-[2.6em]">
        <div class="min-w-0">
          <ResourceContent :model="body" :wide="true" bare navigable @open="emit('open', $event)" />
        </div>
        <aside class="sticky top-[1em] flex flex-col gap-[1.6em]">
          <section v-if="points.length">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.map }}</h2>
            <div class="aw-glance h-[18em] overflow-hidden rounded-[1em]">
              <GeoMapCanvas
                app
                :view="view"
                :bounds="null"
                :frame="frame"
                :frame-padding="{ top: 30, right: 30, bottom: 30, left: 30 }"
                fit-to-bounds
                :markers="markers"
                :routes="routes"
                :colour="POI_COLOUR"
                height="100%"
                :label="`${t.map}: ${model.title?.text ?? ''}`"
                @marker-click="openKey"
              />
            </div>
          </section>
          <section v-if="refs.length">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.contents }}</h2>
            <ul class="flex flex-col gap-[0.5em]">
              <li v-for="r in refs" :key="`${r.target.type}:${r.target.id}`">
                <button type="button" class="aw-row" :class="{ 'opacity-60': r.muted }" @click="emit('open', r.target)">
                  <img v-if="r.image" :src="r.image" alt="" class="h-[3em] w-[3em] flex-none rounded-[0.6em] object-cover" />
                  <span v-else class="flex h-[3em] w-[3em] flex-none items-center justify-center rounded-[0.6em] bg-[var(--t-tint)]"
                    ><component :is="ICON[r.target.type as keyof typeof ICON] ?? MapPin" class="h-[1.1em] w-[1.1em]" aria-hidden="true"
                  /></span>
                  <span class="flex min-w-0 flex-1 flex-col"><strong class="text-[0.9em] leading-snug">{{ r.title }}</strong><span v-if="r.subtitle" class="truncate text-[0.75em] text-[var(--t-muted)]">{{ r.subtitle }}</span></span>
                  <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="photos" :language="ctx.language" />
  </article>
</template>
