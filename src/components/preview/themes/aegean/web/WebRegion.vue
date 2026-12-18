<script setup lang="ts">
/*
 * A place's page on the web with the Aegean theme (owner design "Κέρκυρα — web", D-148): the breadcrumb, the title
 * with "Place · parent" and "Open map"; four counts that lead to their sections; a large photo and a second with "All
 * photos (n)"; a row of tabs to the sections; About beside the map; then Guides, Routes, Points of interest and
 * Events as cards, each with "All (n) ›" to its own page. The place's own texts and photos come from the model (the
 * live form in the editor); what it holds from the saved content.
 */
import { computed, ref } from "vue";
import { Map as MapIcon } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker, type LatLng } from "@/components/map/GeoMapCanvas.vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewImage, PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { crumbsOf, regionCards } from "../cards";
import { regionContent } from "../content";
import { POI_COLOUR, frameOf } from "../items";
import PhotoViewer from "../PhotoViewer.vue";
import WebCard from "./WebCard.vue";
import WebHead from "./WebHead.vue";
import WebPhotos from "./WebPhotos.vue";
import "./web.css";

type View = "map" | "pois" | "routes" | "guides" | "events" | "photos";
const props = defineProps<{ model: PreviewModel; placeId: string; ctx: PreviewContext; appName: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; navigate: [view: View]; home: [] }>();

const t = computed(() => previewStrings(props.ctx.language));
const textOf = (label: string): PreviewText => {
  const b = props.model.blocks.find((x) => x.type === "text" && x.label === label);
  return b && b.type === "text" ? b.value : null;
};
const summary = computed(() => textOf("Summary"));
const description = computed(() => textOf("Description"));
/** The hero, then the gallery, each once. */
const photos = computed<PreviewImage[]>(() => {
  const all = props.model.blocks.flatMap((b) => (b.type === "hero" ? [b.image] : b.type === "gallery" ? b.images : []));
  return all.filter((p, i) => all.findIndex((x) => x.url === p.url) === i);
});
const viewing = ref<number | null>(null);

const place = computed(() => props.ctx.data.places.find((p) => p.id === props.placeId) ?? null);
const parentTitle = computed(() => (place.value?.parentPlaceId ? titleOf(props.ctx, { type: "PLACE", id: place.value.parentPlaceId }) : null));
const crumbs = computed(() => crumbsOf(props.ctx, { type: "PLACE", id: props.placeId }, props.appName));

const cards = computed(() => regionCards(props.ctx, props.placeId));
const counts = computed(() => [
  { key: "guides" as const, n: cards.value.guides.length, label: t.value.guides, tone: "#14213d" },
  { key: "routes" as const, n: cards.value.routes.length, label: t.value.routes, tone: "#d2542d" },
  { key: "pois" as const, n: cards.value.pois.length, label: t.value.poisLong, tone: "#4a1fa8" },
  { key: "events" as const, n: cards.value.events.length, label: t.value.events, tone: "#1f8a55" },
]);

// The tabs: each scrolls to its section. -----------------------------------------------------------------------------

const sections = ref<Record<string, HTMLElement | null>>({});
const setSection = (key: string) => (el: unknown) => (sections.value[key] = el as HTMLElement | null);
const tab = ref("about");
const tabs = computed(() =>
  [
    { key: "about", label: t.value.about, show: true },
    { key: "map", label: t.value.map, show: markers.value.length > 0 },
    { key: "guides", label: t.value.guides, show: cards.value.guides.length > 0 },
    { key: "routes", label: t.value.routes, show: cards.value.routes.length > 0 },
    { key: "pois", label: t.value.poisLong, show: cards.value.pois.length > 0 },
    { key: "events", label: t.value.events, show: cards.value.events.length > 0 },
    { key: "photos", label: t.value.photos, show: photos.value.length > 0 },
  ].filter((x) => x.show),
);
function goTo(key: string) {
  tab.value = key;
  if (key === "photos") {
    viewing.value = 0;
    return;
  }
  sections.value[key === "map" ? "about" : key]?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// The map beside About: the region's points. ------------------------------------------------------------------------

const markers = computed<CanvasMarker[]>(() =>
  regionContent(props.ctx.data, props.placeId)
    .pois.filter((p) => p.latitude != null && p.longitude != null)
    .map((p) => ({ key: p.id, lat: p.latitude!, lng: p.longitude!, label: "", title: titleOf(props.ctx, { type: "POI", id: p.id }), showLabel: false })),
);
const frame = computed(() => frameOf(markers.value.map((m) => [m.lat, m.lng] as LatLng)));
const view = computed(() => (markers.value[0] ? { lat: markers.value[0].lat, lng: markers.value[0].lng, zoom: 10 } : { lat: 0, lng: 0, zoom: 2 }));
</script>

<template>
  <article class="pb-[3em]">
    <div class="aw-page">
      <WebHead
        :crumbs="crumbs"
        :title="model.title?.text ?? ''"
        :missing="model.title?.missing"
        :eyebrow="[t.place, parentTitle].filter(Boolean).join(' · ')"
        @open="emit('open', $event)"
        @home="emit('home')"
      >
        <button v-if="markers.length" type="button" class="aw-primary" @click="emit('navigate', 'map')">
          <MapIcon class="h-[1.15em] w-[1.15em]" aria-hidden="true" />{{ t.openMap }}
        </button>
      </WebHead>

      <!-- What it holds: each count leads to its section. -->
      <div class="mt-[1.1em] grid grid-cols-4 gap-[0.8em]">
        <button
          v-for="c in counts"
          :key="c.key"
          type="button"
          class="aw-card flex items-baseline gap-[0.6em] px-[1.1em] py-[0.9em] disabled:cursor-default"
          :disabled="!c.n"
          @click="goTo(c.key)"
        >
          <strong class="text-[1.6em] font-bold leading-none" :style="{ color: c.tone }">{{ c.n }}</strong>
          <span class="truncate text-[0.8em] text-[var(--t-muted)]">{{ c.label }}</span>
        </button>
      </div>

      <!-- Photos: a large one and a second, with all of them. -->
      <WebPhotos :photos="photos" :language="ctx.language" class="mt-[1.6em]" @view="viewing = $event" />

      <!-- Tabs to the sections. -->
      <nav class="mt-[1.6em] flex gap-[1.8em] overflow-x-auto border-b border-[var(--t-border)] [scrollbar-width:none]" :aria-label="model.title?.text ?? ''">
        <button
          v-for="x in tabs"
          :key="x.key"
          type="button"
          class="flex-none pb-[0.6em] text-[0.9em] font-bold"
          :class="tab === x.key ? 'text-[var(--t-text)] shadow-[inset_0_-3px_0_#4a1fa8]' : 'text-[var(--t-muted)]'"
          :aria-current="tab === x.key ? 'true' : undefined"
          @click="goTo(x.key)"
        >
          {{ x.label }}
        </button>
      </nav>

      <!-- About, and the map beside it. -->
      <div :ref="setSection('about')" class="mt-[1.6em] grid scroll-mt-[1em] gap-[2.2em]" :class="markers.length ? 'grid-cols-2' : 'grid-cols-1'">
        <section>
          <h2 class="aw-h2 mb-[0.6em]">{{ t.about }}</h2>
          <p v-if="summary" class="aw-lead" :class="{ 'aw-missing': summary.missing }">{{ summary.text }}</p>
          <p v-if="description" class="aw-body mt-[0.9em]" :class="{ 'aw-missing': description.missing }">{{ description.text }}</p>
        </section>
        <section v-if="markers.length">
          <div class="aw-head !mb-[0.6em]">
            <h2 class="aw-h2">{{ t.map }}</h2>
            <span class="text-[0.8em] text-[var(--t-muted)]">{{ t.placesCount(markers.length) }}</span>
          </div>
          <div class="aw-glance relative h-[19em] overflow-hidden rounded-[1.1em]">
            <div class="pointer-events-none h-full">
              <GeoMapCanvas app :view="view" :bounds="null" :frame="frame" fit-to-bounds :markers="markers" :colour="POI_COLOUR" height="100%" :label="`${t.map}: ${model.title?.text ?? ''}`" />
            </div>
            <button type="button" class="aw-pill absolute right-[0.9em] top-[0.9em] z-[500]" @click="emit('navigate', 'map')">
              <MapIcon class="h-[1.1em] w-[1.1em] text-[#4a1fa8]" aria-hidden="true" />{{ t.openMap }}
            </button>
          </div>
        </section>
      </div>

      <!-- Guides -->
      <section v-if="cards.guides.length" :ref="setSection('guides')" class="mt-[2.6em] scroll-mt-[1em]">
        <div class="aw-head">
          <h2 class="aw-h2">{{ t.guides }}</h2>
          <button type="button" class="aw-more" @click="emit('navigate', 'guides')">{{ t.allCount(cards.guides.length, "m") }} ›</button>
        </div>
        <div class="grid grid-cols-2 gap-[1em]">
          <WebCard v-for="c in cards.guides.slice(0, 2)" :key="c.target.id" kind="guide" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
      </section>

      <!-- Routes -->
      <section v-if="cards.routes.length" :ref="setSection('routes')" class="mt-[2.6em] scroll-mt-[1em]">
        <div class="aw-head">
          <h2 class="aw-h2">{{ t.routes }}</h2>
          <button type="button" class="aw-more" @click="emit('navigate', 'routes')">{{ t.allCount(cards.routes.length, "f") }} ›</button>
        </div>
        <div class="grid grid-cols-3 gap-[1em]">
          <WebCard v-for="c in cards.routes.slice(0, 3)" :key="c.target.id" kind="route" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
      </section>

      <!-- Points of interest -->
      <section v-if="cards.pois.length" :ref="setSection('pois')" class="mt-[2.6em] scroll-mt-[1em]">
        <div class="aw-head">
          <h2 class="aw-h2">{{ t.poisLong }}</h2>
          <button type="button" class="aw-more" @click="emit('navigate', 'pois')">{{ t.allCount(cards.pois.length, "n") }} ›</button>
        </div>
        <div class="grid grid-cols-4 gap-[1em]">
          <WebCard v-for="c in cards.pois.slice(0, 8)" :key="c.target.id" kind="poi" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
      </section>

      <!-- Events -->
      <section v-if="cards.events.length" :ref="setSection('events')" class="mt-[2.6em] scroll-mt-[1em]">
        <div class="aw-head">
          <h2 class="aw-h2">{{ t.events }}</h2>
          <button type="button" class="aw-more" @click="emit('navigate', 'events')">{{ t.allCount(cards.events.length, "f") }} ›</button>
        </div>
        <div class="grid grid-cols-3 gap-[1em]">
          <WebCard v-for="c in cards.events.slice(0, 3)" :key="c.target.id" kind="event" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
      </section>
    </div>

    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="photos" :language="ctx.language" />
  </article>
</template>
