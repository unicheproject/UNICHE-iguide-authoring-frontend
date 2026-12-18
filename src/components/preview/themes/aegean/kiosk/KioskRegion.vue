<script setup lang="ts">
/*
 * A place's page on the kiosk (owner design, D-141): the hero with the place's chip, title and summary; four count
 * cards that choose what the list shows (points of interest, routes, guides, events; the chosen one dark); then the
 * list on the left and the place's map on the right, with "Open map" to the map page.
 */
import { computed, ref } from "vue";
import { BookOpen, CalendarDays, ChevronRight, Map as MapIcon, MapPin, Route as RouteIcon } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker, type CanvasRoute } from "@/components/map/GeoMapCanvas.vue";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { previewStrings } from "@/components/preview/strings";
import { EVENT_COLOUR, POI_COLOUR, frameOf, kioskItems, type KioskKind } from "../items";

const props = defineProps<{ model: PreviewModel; placeId: string; ctx: PreviewContext }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; map: [] }>();

const t = computed(() => previewStrings(props.ctx.language));
const hero = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "hero");
  return b && b.type === "hero" ? b.image : null;
});
const summary = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "text" && x.label === "Summary");
  return b && b.type === "text" ? b.value : null;
});
const place = computed(() => props.ctx.data.places.find((p) => p.id === props.placeId) ?? null);
const parentTitle = computed(() => (place.value?.parentPlaceId ? titleOf(props.ctx, { type: "PLACE", id: place.value.parentPlaceId }) : null));

const items = computed(() => kioskItems(props.ctx, props.placeId));
const tabs = computed(() =>
  (
    [
      { kind: "poi", label: t.value.poisLong, tone: "var(--t-accent)" },
      { kind: "route", label: t.value.routes, tone: "var(--t-secondary)" },
      { kind: "guide", label: t.value.guides, tone: "var(--t-text)" },
      { kind: "event", label: t.value.events, tone: EVENT_COLOUR },
    ] as { kind: KioskKind; label: string; tone: string }[]
  ).map((x) => ({ ...x, n: items.value.filter((i) => i.kind === x.kind).length })),
);
const chosen = ref<KioskKind>(tabs.value.find((x) => x.n)?.kind ?? "poi");
const list = computed(() => items.value.filter((i) => i.kind === chosen.value));
const chosenLabel = computed(() => tabs.value.find((x) => x.kind === chosen.value)?.label ?? "");
const ICONS = { poi: MapPin, route: RouteIcon, guide: BookOpen, event: CalendarDays };

// The map beside the list: every point of interest, route line and event of the place.
const markers = computed<CanvasMarker[]>(() =>
  items.value
    .filter((i) => i.at && (i.kind === "poi" || i.kind === "event"))
    .map((i) => ({
      key: i.key,
      lat: i.at![0],
      lng: i.at![1],
      label: "",
      title: i.title,
      kind: i.kind === "event" ? ("event" as const) : ("poi" as const),
      showLabel: false,
      colour: i.kind === "event" ? EVENT_COLOUR : undefined,
    })),
);
const routes = computed<CanvasRoute[]>(() => items.value.filter((i) => i.points && i.points.length > 1).map((i) => ({ key: i.key, points: i.points! })));
const frame = computed(() => frameOf([...markers.value.map((m) => [m.lat, m.lng] as [number, number]), ...routes.value.flatMap((r) => r.points)]));
const view = computed(() => (markers.value[0] ? { lat: markers.value[0].lat, lng: markers.value[0].lng, zoom: 11 } : { lat: 0, lng: 0, zoom: 2 }));
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- Hero -->
    <section class="relative isolate flex min-h-[12.5em] flex-none flex-col justify-end overflow-hidden bg-[var(--t-primary)] px-[1.2em] pb-[1em] pt-[2em] text-white">
      <img v-if="hero" :src="hero.url" :alt="hero.alt" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.65),rgba(0,0,0,0)_65%)]" aria-hidden="true"></div>
      <span class="mb-[0.5em] self-start rounded-full bg-black/45 px-[0.7em] py-[0.25em] text-[0.55em] font-semibold backdrop-blur-sm">
        {{ t.place }}<template v-if="parentTitle"> · {{ parentTitle }}</template>
      </span>
      <h2 class="text-[2.6em] font-bold leading-none [font-family:var(--t-heading)] [text-shadow:0_2px_10px_rgba(0,0,0,0.3)]" :class="{ missing: model.title?.missing }">
        {{ model.title?.text ?? "" }}
      </h2>
      <p v-if="summary" class="mt-[0.45em] line-clamp-2 max-w-[44em] text-[0.68em] leading-snug" :class="{ missing: summary.missing }">{{ summary.text }}</p>
    </section>

    <!-- Count cards, which choose the list. -->
    <div class="grid flex-none grid-cols-4 gap-[0.5em] px-[1.2em] pt-[0.9em]" role="tablist">
      <button
        v-for="x in tabs"
        :key="x.kind"
        type="button"
        role="tab"
        class="flex flex-col items-start rounded-[var(--t-radius)] px-[0.7em] py-[0.6em] text-start"
        :class="chosen === x.kind ? 'bg-[var(--t-primary)] text-[var(--t-on-primary)]' : 'kiosk-surface'"
        :aria-selected="chosen === x.kind"
        @click="chosen = x.kind"
      >
        <strong class="text-[1.6em] font-bold leading-none [font-family:var(--t-heading)]" :style="chosen === x.kind ? undefined : { color: x.tone }">{{ x.n }}</strong>
        <span class="mt-[0.35em] text-[0.55em] font-semibold leading-tight">{{ x.label }}</span>
      </button>
    </div>

    <!-- The chosen list, and the map beside it. -->
    <div class="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr] gap-[0.7em] px-[1.2em] pb-[0.9em] pt-[0.9em]">
      <section class="flex min-h-0 flex-col" role="tabpanel">
        <h3 class="mb-[0.5em] flex-none text-[0.85em] font-bold [font-family:var(--t-heading)]">{{ chosenLabel }}</h3>
        <ul v-if="list.length" class="flex min-h-0 flex-col gap-[0.4em] overflow-y-auto pb-[0.2em] pe-[0.2em]">
          <li v-for="i in list" :key="i.key">
            <button type="button" class="kiosk-surface flex w-full items-center gap-[0.6em] p-[0.4em] text-start" @click="emit('open', i.target)">
              <span class="flex h-[2.6em] w-[3.2em] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.6)] bg-[var(--t-tint)]">
                <img v-if="i.image" :src="i.image" alt="" class="h-full w-full object-cover" />
                <component :is="ICONS[i.kind]" v-else class="h-[1em] w-[1em] text-[var(--t-muted)]" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="line-clamp-2 text-[0.62em] font-bold leading-snug">{{ i.title }}</span>
                <span v-if="i.subtitle" class="truncate text-[0.5em] text-[var(--t-secondary)]">{{ i.subtitle }}</span>
              </span>
              <ChevronRight class="h-[0.8em] w-[0.8em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p v-else class="text-[0.6em] text-[var(--t-muted)]">{{ t.nothingHere }}</p>
      </section>

      <div class="kiosk-map relative min-h-0 overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)]">
        <div class="pointer-events-none h-full">
          <GeoMapCanvas
            app
            :view="view"
            :bounds="null"
            :frame="frame"
            fit-to-bounds
            :markers="markers"
            :routes="routes"
            :colour="POI_COLOUR"
            height="100%"
            :label="`${t.map}: ${model.title?.text ?? ''}`"
          />
        </div>
        <button
          type="button"
          class="absolute left-[0.5em] top-[0.5em] z-[500] flex items-center gap-[0.35em] rounded-full bg-[var(--t-surface,var(--t-bg))] px-[0.7em] py-[0.3em] text-[0.55em] font-bold text-[var(--t-accent)] shadow-[0_1px_4px_rgba(0,0,0,0.15)]"
          @click="emit('map')"
        >
          <MapIcon class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ t.openMap }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kiosk-surface {
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
.kiosk-map :deep(.leaflet-control:not(.leaflet-control-attribution)) {
  display: none;
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
