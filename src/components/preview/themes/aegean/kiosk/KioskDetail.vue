<script setup lang="ts">
/*
 * A point of interest, route, guide or event on the kiosk (owner decision: two columns, D-141): the hero across the top
 * with the kind and the title, then the texts, facts, photos and links on the left, and its map on the right (a
 * point's pin, a route's line with lettered ends, an event's place, a guide's points). A route's stops are listed in
 * order and "Start the route" walks them (RouteStops, D-095). Every heading follows the previewed language.
 */
import { computed, ref } from "vue";
import { ArrowRight, ChevronRight, MapPin } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker, type CanvasRoute, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import type { PreviewBlock, PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { textHeading } from "../content";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import RouteStops from "@/components/preview/RouteStops.vue";
import { previewStrings } from "@/components/preview/strings";
import { EVENT_COLOUR, POI_COLOUR, frameOf } from "../items";

const props = defineProps<{ model: PreviewModel; ctx: PreviewContext }>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const t = computed(() => previewStrings(props.ctx.language));
const kind = computed(() => props.model.target?.type ?? null);
const kindName = computed(() => ({ POI: t.value.poi, ROUTE: t.value.route, GUIDE: t.value.guide, EVENT: t.value.event, PLACE: t.value.place })[kind.value ?? "POI"] ?? "");
const hero = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "hero");
  return b && b.type === "hero" ? b.image : null;
});
const summary = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "text" && x.label === "Summary");
  return b && b.type === "text" ? b.value : null;
});
/**
 * The body: everything but the hero, the summary (the lead), maps (drawn on the right) and empty texts; the facts and
 * texts first, then photos, a route's stops, and the rest.
 */
const ORDER: Partial<Record<PreviewBlock["type"], number>> = { facts: 0, text: 1, gallery: 2, route: 3 };
const body = computed(() =>
  props.model.blocks
    .filter((b) => b.type !== "hero" && b.type !== "map" && !(b.type === "text" && (b.label === "Summary" || !b.value)) && !(b.type === "list" && !b.items.length))
    .map((b, i) => ({ b, i }))
    .sort((x, y) => (ORDER[x.b.type] ?? 4) - (ORDER[y.b.type] ?? 4) || x.i - y.i)
    .map(({ b }) => b),
);
const routeBlock = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "route");
  return b && b.type === "route" ? b : null;
});
const stops = computed(() => routeBlock.value?.stops ?? []);
const ends = computed(() => stops.value.length > 1 && !routeBlock.value?.loop);
const badge = (i: number) => (ends.value && i === 0 ? t.value.startLetter : ends.value && i === stops.value.length - 1 ? t.value.endLetter : String(i + 1));
const isEnd = (i: number) => ends.value && (i === 0 || i === stops.value.length - 1);
/** Fact chips with an icon (a route's); other facts carry English labels and stay out. */
const factsOf = (b: PreviewBlock) => (b.type === "facts" ? b.items.filter((f) => f.icon) : []);

const walking = ref<number | null>(null);

// The map on the right. ----------------------------------------------------------------------------------------------

const data = computed(() => props.ctx.data);
const poiAt = (id: string | null | undefined): LatLng | null => {
  const p = id ? data.value.pois.find((x) => x.id === id) : null;
  return p && p.latitude != null && p.longitude != null ? [p.latitude, p.longitude] : null;
};
const placeAt = (id: string | null | undefined): LatLng | null => {
  const p = id ? data.value.places.find((x) => x.id === id) : null;
  return p && p.latitude != null && p.longitude != null ? [p.latitude, p.longitude] : null;
};
const mapContent = computed<{ markers: CanvasMarker[]; routes: CanvasRoute[]; lines: LatLng[][] }>(() => {
  const target = props.model.target;
  const pin = (key: string, at: LatLng, title: string, event = false): CanvasMarker => ({
    key, lat: at[0], lng: at[1], label: "", title, kind: event ? "event" : "poi", showLabel: false, colour: event ? EVENT_COLOUR : undefined,
  });
  if (target?.type === "ROUTE" && !routeBlock.value?.indoor) {
    const placed = stops.value.map((s, i) => ({ s, i })).filter((x) => x.s.lat !== null && x.s.lng !== null);
    const path = placed.map(({ s }) => [s.lat!, s.lng!] as LatLng);
    if (routeBlock.value?.loop && path.length > 2) path.push(path[0]);
    return {
      markers: placed.map(({ s, i }) => ({
        key: String(i), lat: s.lat!, lng: s.lng!, label: badge(i), title: s.title, kind: "stop" as const, showLabel: false, clickable: true,
        colour: isEnd(i) ? ROUTE_COLOUR : undefined,
      })),
      routes: [],
      lines: path.length > 1 ? [path] : [],
    };
  }
  if (target?.type === "POI") {
    const at = poiAt(target.id);
    return { markers: at ? [pin(target.id, at, props.model.title?.text ?? "")] : [], routes: [], lines: [] };
  }
  if (target?.type === "EVENT") {
    const e = data.value.events.find((x) => x.id === target.id);
    const at = poiAt(e?.poiId) ?? placeAt(e?.placeId);
    return { markers: at ? [pin(target.id, at, props.model.title?.text ?? "", true)] : [], routes: [], lines: [] };
  }
  if (target?.type === "GUIDE") {
    // The points and routes its references open, from the page itself (the live form in the editor).
    const refs = props.model.blocks.flatMap((b) => (b.type === "reference" && b.item.target ? [b.item.target] : []));
    const markers = refs.flatMap((r) => {
      const at = r.type === "POI" ? poiAt(r.id) : r.type === "PLACE" ? placeAt(r.id) : null;
      return at ? [pin(`${r.type}:${r.id}`, at, "")] : [];
    });
    const routes = refs.flatMap((r) => {
      const route = r.type === "ROUTE" ? data.value.routes.find((x) => x.id === r.id) : null;
      const points = route ? [...route.stops].sort((a, b) => a.position - b.position).map((s) => poiAt(s.poiId)).filter((x): x is LatLng => !!x) : [];
      return points.length > 1 ? [{ key: r.id, points }] : [];
    });
    return { markers, routes, lines: [] };
  }
  return { markers: [], routes: [], lines: [] };
});
const allPoints = computed<LatLng[]>(() => [
  ...mapContent.value.markers.map((m) => [m.lat, m.lng] as LatLng),
  ...mapContent.value.routes.flatMap((r) => r.points),
  ...mapContent.value.lines.flat(),
]);
const hasMap = computed(() => allPoints.value.length > 0);
const frame = computed(() => frameOf(allPoints.value));
const view = computed(() => (allPoints.value[0] ? { lat: allPoints.value[0][0], lng: allPoints.value[0][1], zoom: 13 } : { lat: 0, lng: 0, zoom: 2 }));
function openStop(key: string) {
  const target = stops.value[Number(key)]?.target;
  if (target) emit("open", target);
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- Hero -->
    <section class="relative isolate flex min-h-[10.5em] flex-none flex-col justify-end overflow-hidden bg-[var(--t-primary)] px-[1.2em] pb-[0.9em] pt-[1.5em] text-white">
      <img v-if="hero" :src="hero.url" :alt="hero.alt" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.65),rgba(0,0,0,0)_70%)]" aria-hidden="true"></div>
      <span class="mb-[0.45em] self-start rounded-full bg-black/45 px-[0.7em] py-[0.25em] text-[0.55em] font-semibold backdrop-blur-sm">{{ kindName }}</span>
      <h2 class="text-[1.9em] font-bold leading-[1.05] [font-family:var(--t-heading)] [text-shadow:0_2px_10px_rgba(0,0,0,0.3)] [text-wrap:balance]" :class="{ missing: model.title?.missing }">
        {{ model.title?.text ?? "" }}
      </h2>
    </section>

    <div class="grid min-h-0 flex-1 gap-[0.8em] p-[1.2em]" :class="hasMap ? 'grid-cols-[1.2fr_1fr]' : 'grid-cols-1'">
      <!-- Left: the walk through a route's stops, else the page's content. -->
      <div v-if="walking !== null" class="min-h-0 overflow-y-auto pe-[0.2em] text-[0.7em]">
        <RouteStops
          :walking="walking"
          :stops="stops"
          :loop="routeBlock?.loop ?? false"
          :indoor="routeBlock?.indoor ?? false"
          :wide="false"
          navigable
          :language-code="ctx.language"
          missing-note=""
          @update:walking="walking = $event"
          @open="emit('open', $event)"
        />
      </div>
      <div v-else class="flex min-h-0 flex-col gap-[1em] overflow-y-auto pe-[0.2em]">
        <p v-if="summary" class="text-[0.8em] font-normal leading-snug text-[var(--t-accent)] [font-family:var(--t-heading)]" :class="{ missing: summary.missing }">{{ summary.text }}</p>

        <template v-for="(b, n) in body" :key="n">
          <div v-if="b.type === 'facts' && factsOf(b).length" class="flex flex-wrap gap-[0.35em]">
            <span v-for="f in factsOf(b)" :key="f.value" class="rounded-full bg-[var(--t-tint)] px-[0.7em] py-[0.2em] text-[0.55em] font-semibold">{{ f.value }}</span>
          </div>

          <section v-else-if="b.type === 'text' && b.value">
            <h3 v-if="b.label !== 'Description'" class="kiosk-heading">{{ textHeading(b.heading ?? b.label, t) }}</h3>
            <p class="whitespace-pre-line text-[0.62em] leading-relaxed" :class="{ missing: b.value.missing }">{{ b.value.text }}</p>
          </section>

          <section v-else-if="b.type === 'gallery'">
            <h3 class="kiosk-heading">{{ t.photos }}</h3>
            <div class="grid grid-cols-3 gap-[0.35em]">
              <img v-for="p in b.images" :key="p.url" :src="p.url" :alt="p.alt" class="aspect-[4/3] w-full rounded-[calc(var(--t-radius)*0.6)] object-cover" />
            </div>
          </section>

          <section v-else-if="b.type === 'route' && b.stops.length">
            <div class="mb-[0.5em] flex items-baseline justify-between gap-[0.5em]">
              <h3 class="kiosk-heading !mb-0">{{ t.stopsLabel }}</h3>
              <span class="text-[0.5em] font-semibold text-[var(--t-secondary)]">{{ t.stopsInOrder(b.stops.length) }}</span>
            </div>
            <ol class="flex flex-col gap-[0.35em]">
              <li v-for="(s, i) in b.stops" :key="i">
                <button type="button" class="kiosk-row" :disabled="!s.target" @click="s.target && emit('open', s.target)">
                  <span class="relative flex h-[2.4em] w-[2.8em] flex-none items-center justify-center rounded-[calc(var(--t-radius)*0.6)] bg-[var(--t-tint)]">
                    <img v-if="s.image" :src="s.image.url" alt="" class="h-full w-full rounded-[calc(var(--t-radius)*0.6)] object-cover" />
                    <MapPin v-else class="h-[1em] w-[1em] text-[var(--t-muted)]" aria-hidden="true" />
                    <span class="absolute -left-[0.3em] -top-[0.3em] flex h-[1.3em] min-w-[1.3em] items-center justify-center rounded-full px-[0.15em] text-[0.5em] font-bold text-white" :style="{ background: isEnd(i) ? ROUTE_COLOUR : 'var(--t-primary)' }" aria-hidden="true">{{ badge(i) }}</span>
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="line-clamp-2 block text-[0.6em] font-bold leading-snug">{{ s.title }}</span>
                    <span class="block text-[0.48em] text-[var(--t-muted)]">{{ ends && i === 0 ? t.startStop : ends && i === b.stops.length - 1 ? t.endStop : t.stopN(i + 1) }}</span>
                  </span>
                  <ChevronRight v-if="s.target" class="h-[0.8em] w-[0.8em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            </ol>
            <button
              type="button"
              class="mt-[0.6em] flex w-full items-center justify-center gap-[0.45em] rounded-[calc(var(--t-radius)*0.8)] bg-[var(--t-primary)] px-[1em] py-[0.6em] text-[0.62em] font-bold text-[var(--t-on-primary)]"
              @click="walking = 0"
            >
              {{ t.startRoute }}<ArrowRight class="h-[1.05em] w-[1.05em] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </section>

          <section v-else-if="b.type === 'list'">
            <h3 class="kiosk-heading">{{ textHeading(b.heading, t) }}</h3>
            <ul class="flex flex-col gap-[0.35em]">
              <li v-for="(item, i) in b.items" :key="i">
                <button v-if="item.target" type="button" class="kiosk-row" @click="emit('open', item.target)">
                  <span class="min-w-0 flex-1">
                    <span class="block text-[0.6em] font-bold leading-snug">{{ item.title }}</span>
                    <span v-if="item.subtitle" class="block text-[0.48em] text-[var(--t-muted)]">{{ item.subtitle }}</span>
                  </span>
                  <ChevronRight class="h-[0.8em] w-[0.8em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
                <p v-else class="kiosk-row" :class="{ 'opacity-60': item.muted }">
                  <span class="text-[0.6em] font-semibold">{{ item.title }}</span>
                </p>
              </li>
            </ul>
          </section>

          <button v-else-if="b.type === 'reference' && b.item.target" type="button" class="kiosk-row" @click="emit('open', b.item.target)">
            <span class="min-w-0 flex-1">
              <span class="block text-[0.6em] font-bold leading-snug">{{ b.item.title }}</span>
              <span v-if="b.item.subtitle" class="block text-[0.48em] text-[var(--t-muted)]">{{ b.item.subtitle }}</span>
            </span>
            <ChevronRight class="h-[0.8em] w-[0.8em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
          </button>

          <!-- A guide's story and anything else: drawn as the app draws it, smaller. -->
          <div v-else-if="b.type === 'story' || b.type === 'audio' || b.type === 'video' || b.type === 'link'" class="text-[0.62em]">
            <ResourceContent :model="{ ...model, title: null, blocks: [b] }" :wide="false" bare navigable @open="emit('open', $event)" />
          </div>
        </template>
      </div>

      <!-- Right: its map. -->
      <div v-if="hasMap" class="kiosk-map min-h-0 overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)]">
        <GeoMapCanvas
          app
          :view="view"
          :bounds="null"
          :frame="frame"
          fit-to-bounds
          :markers="mapContent.markers"
          :routes="mapContent.routes"
          :lines="mapContent.lines"
          :colour="POI_COLOUR"
          height="100%"
          :label="`${t.map}: ${model.title?.text ?? ''}`"
          @marker-click="openStop"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.kiosk-heading {
  margin-bottom: 0.45em;
  font-family: var(--t-heading);
  font-size: 0.78em;
  font-weight: 700;
}
.kiosk-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.6em;
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  padding: 0.45em 0.6em 0.45em 0.5em;
  text-align: start;
}
/* Zoom only: no recentre or full-screen button, and the kiosk's own legend. */
.kiosk-map :deep(.ig-map-legend),
.kiosk-map :deep(.ig-map-group:not(:first-child)) {
  display: none;
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
