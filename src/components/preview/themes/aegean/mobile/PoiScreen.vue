<script setup lang="ts">
/*
 * A point of interest on a phone with the Aegean theme (owner design, D-145): the hero edge to edge under the floating
 * header with "Point of interest · place, parent", the title and, for a route's stop, "Stop n on «route»"; About (the
 * summary as a lead, then the description); Photos as a rail; On the map (the point as a teardrop with its name, the
 * "Open map" to the place's map); On these routes; Where (its place); then the visit and
 * accessibility texts and any audio or video. The point's own texts and media come from the model (the live form in
 * the editor); its routes and place from the saved content.
 */
import { ChevronRight, MapPin, Map as MapIcon, Route as RouteIcon } from "lucide-vue-next";
import GeoMapCanvas from "@/components/map/GeoMapCanvas.vue";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { textHeading } from "../content";
import { POI_COLOUR } from "../items";
import PhotoViewer from "../PhotoViewer.vue";
import { usePoiPage } from "../usePoiPage";

const props = defineProps<{
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; map: [placeId: string] }>();

const { t, hero, summary, description, moreTexts, photos, viewing, media, place, placeLine, placeRow, routes, firstRoute, at, markers, frame } = usePoiPage(props);

</script>

<template>
  <article class="pb-[1.4em]">
    <!-- Hero, edge to edge under the floating header. -->
    <header class="relative isolate flex min-h-[21em] flex-col justify-end overflow-hidden bg-[var(--t-primary)] px-[1.1em] pb-[1.2em] pt-[4.5em] text-white">
      <img v-if="hero" :src="hero.url" :alt="hero.alt" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.7),rgba(0,0,0,0)_65%)]" aria-hidden="true"></div>
      <span class="mb-[0.55em] self-start rounded-full bg-black/45 px-[0.7em] py-[0.25em] text-[0.66em] font-semibold backdrop-blur-sm">
        {{ t.poi }}<template v-if="placeLine"> · {{ placeLine }}</template>
      </span>
      <h1 class="text-[2.1em] font-bold leading-[1.05] [font-family:var(--t-heading)] [text-shadow:0_2px_10px_rgba(0,0,0,0.3)] [text-wrap:balance]" :class="{ missing: model.title?.missing }">
        {{ model.title?.text ?? "" }}
      </h1>
      <button
        v-if="firstRoute"
        type="button"
        class="mt-[0.7em] flex max-w-full items-center gap-[0.4em] self-start rounded-full bg-white/20 px-[0.75em] py-[0.3em] text-start text-[0.66em] font-semibold backdrop-blur-sm"
        @click="emit('open', firstRoute.target)"
      >
        <RouteIcon class="h-[1.1em] w-[1.1em] flex-none" aria-hidden="true" />
        <span class="truncate">{{ t.stopOnRoute(firstRoute.stop, firstRoute.title) }}</span>
      </button>
    </header>

    <div class="flex flex-col gap-[calc(1.5em*var(--t-space))] px-[1em] pt-[1em]">
      <!-- About -->
      <section v-if="summary || description" class="flex flex-col gap-[0.6em]">
        <h2 class="poi-heading !mb-0">{{ t.about }}</h2>
        <p v-if="summary" class="text-[1.12em] font-normal leading-snug [font-family:var(--t-heading)]" :class="{ missing: summary.missing }">{{ summary.text }}</p>
        <p v-if="description" class="whitespace-pre-line text-[0.82em] leading-relaxed text-[var(--t-muted)]" :class="{ missing: description.missing }">{{ description.text }}</p>
      </section>

      <!-- Photos -->
      <section v-if="photos.length">
        <div class="poi-head">
          <h2 class="poi-heading !mb-0">{{ t.photos }}</h2>
          <span class="text-[0.72em] text-[var(--t-muted)]">{{ photos.length }}</span>
        </div>
        <div class="-mx-[1em] flex snap-x gap-[0.5em] overflow-x-auto px-[1em] pb-[0.2em] [scrollbar-width:none]">
          <button
            v-for="(p, i) in photos"
            :key="p.url"
            type="button"
            class="h-[8.5em] w-[13em] flex-none snap-start overflow-hidden rounded-[var(--t-radius)]"
            :class="{ 'w-full': photos.length === 1 }"
            :aria-label="`${t.photoOf(i + 1, photos.length)}: ${p.caption ?? p.alt}`"
            @click="viewing = i"
          >
            <img :src="p.url" :alt="p.alt" class="h-full w-full object-cover" />
          </button>
        </div>
      </section>

      <!-- On the map -->
      <section v-if="at">
        <div class="poi-head">
          <h2 class="poi-heading !mb-0">{{ t.onMap }}</h2>
          <span v-if="placeLine" class="truncate text-[0.72em] font-semibold text-[var(--t-secondary)]">{{ placeLine }}</span>
        </div>
        <div class="poi-map relative h-[12em] overflow-hidden rounded-[var(--t-radius)]">
          <div class="pointer-events-none h-full">
            <GeoMapCanvas
              app
              :view="{ lat: at[0], lng: at[1], zoom: 12 }"
              :bounds="null"
              :frame="frame"
              fit-to-bounds
              :markers="markers"
              :colour="POI_COLOUR"
              height="100%"
              :label="`${t.map}: ${model.title?.text ?? ''}`"
            />
          </div>
          <button
            v-if="place"
            type="button"
            class="absolute bottom-[1.7em] left-[0.6em] z-[500] flex items-center gap-[0.4em] rounded-full bg-white px-[0.85em] py-[0.45em] text-[0.72em] font-bold text-[#4a1fa8] shadow-[0_1px_4px_rgba(0,0,0,0.18)]"
            @click="emit('map', place.id)"
          >
            <MapIcon class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ t.openMap }}
          </button>
        </div>
      </section>

      <!-- On these routes -->
      <section v-if="routes.length">
        <h2 class="poi-heading">{{ t.onTheseRoutes }}</h2>
        <ul class="flex flex-col gap-[0.5em]">
          <li v-for="r in routes" :key="r.target.id">
            <button type="button" class="poi-row" @click="emit('open', r.target)">
              <span class="flex h-[3.2em] w-[3.6em] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.6)] bg-[var(--t-tint)]">
                <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
                <RouteIcon v-else class="h-[1.1em] w-[1.1em] text-[var(--t-muted)]" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
                <span class="line-clamp-2 text-[0.86em] font-bold leading-snug">{{ r.title }}</span>
                <span class="truncate text-[0.7em] text-[var(--t-muted)]">{{ r.subtitle }}</span>
              </span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <!-- Where -->
      <section v-if="placeRow">
        <h2 class="poi-heading">{{ t.where }}</h2>
        <button type="button" class="poi-row" @click="emit('open', placeRow.target)">
          <span class="flex h-[3.2em] w-[3.6em] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.6)] bg-[var(--t-tint)]">
            <img v-if="placeRow.image" :src="placeRow.image" alt="" class="h-full w-full object-cover" />
            <MapPin v-else class="h-[1.1em] w-[1.1em] text-[var(--t-muted)]" aria-hidden="true" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
            <span class="truncate text-[0.86em] font-bold">{{ placeRow.title }}</span>
            <span class="truncate text-[0.7em] text-[var(--t-muted)]">{{ placeRow.subtitle }}</span>
          </span>
          <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </section>

      <!-- When you are there, Accessibility -->
      <section v-for="b in moreTexts" :key="b.label">
        <h2 class="poi-heading">{{ textHeading(b.heading ?? b.label, t) }}</h2>
        <p class="whitespace-pre-line text-[0.82em] leading-relaxed text-[var(--t-muted)]" :class="{ missing: b.value?.missing }">{{ b.value?.text }}</p>
      </section>

      <!-- Audio and video, as the app draws them. -->
      <ResourceContent v-if="media.length" :model="{ ...model, title: null, blocks: media }" :wide="false" bare navigable @open="emit('open', $event)" />
    </div>

    <!-- A photo, full screen, over the whole app. -->
    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="photos" :language="language" />
  </article>
</template>

<style scoped>
.poi-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75em;
  margin-bottom: 0.6em;
}
.poi-heading {
  margin-bottom: 0.6em;
  font-family: var(--t-heading);
  font-size: 1.02em;
  font-weight: 700;
}
.poi-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75em;
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.07);
  padding: 0.55em 0.7em 0.55em 0.55em;
  text-align: start;
}
/* A glance: no buttons on the map; the credits on one line. */
.poi-map :deep(.leaflet-control:not(.leaflet-control-attribution)) {
  display: none;
}
.poi-map :deep(.leaflet-control-attribution) {
  font-size: 8px;
  white-space: nowrap;
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
