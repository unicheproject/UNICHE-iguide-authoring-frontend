<script setup lang="ts">
/*
 * A point of interest on the web with the Aegean theme (D-148, in the look of "Κέρκυρα — web" and the phone's D-145):
 * the breadcrumb, the title with "Point of interest · place" and, for a route's stop, "Stop n on «route»"; the hero
 * and the next photo, all of them full screen; then About, the visit and accessibility texts and any audio or video
 * on the left, and beside them the point alone on the map, Where and On these routes. The same data as the phone's
 * page (usePoiPage).
 */
import { computed } from "vue";
import { ChevronRight, MapPin, Map as MapIcon, Route as RouteIcon } from "lucide-vue-next";
import GeoMapCanvas from "@/components/map/GeoMapCanvas.vue";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { crumbsOf } from "../cards";
import { textHeading } from "../content";
import { POI_COLOUR } from "../items";
import PhotoViewer from "../PhotoViewer.vue";
import { usePoiPage } from "../usePoiPage";
import WebHead from "./WebHead.vue";
import WebPhotos from "./WebPhotos.vue";
import "./web.css";

const props = defineProps<{
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
  appName: string;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; map: [placeId: string]; home: [] }>();

const { t, ctx, hero, summary, description, moreTexts, photos, viewing, media, place, placeLine, placeRow, routes, firstRoute, at, markers, frame } = usePoiPage(props);
const crumbs = computed(() => (props.model.target ? crumbsOf(ctx.value, props.model.target, props.appName) : []));
/** The hero first, then the gallery, each once. */
const all = computed(() => [...(hero.value ? [hero.value] : []), ...photos.value.filter((p) => p.url !== hero.value?.url)]);
</script>

<template>
  <article class="pb-[3em]">
    <div class="aw-page">
      <WebHead
        :crumbs="crumbs"
        :title="model.title?.text ?? ''"
        :missing="model.title?.missing"
        :eyebrow="[t.poi, placeLine].filter(Boolean).join(' · ')"
        @open="emit('open', $event)"
        @home="emit('home')"
      >
        <template #below>
          <button v-if="firstRoute" type="button" class="mt-[0.7em] inline-flex items-center gap-[0.45em] rounded-full bg-[#FBE9E3] px-[0.9em] py-[0.4em] text-[0.78em] font-semibold text-[#B2401F]" @click="emit('open', firstRoute.target)">
            <RouteIcon class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.stopOnRoute(firstRoute.stop, firstRoute.title) }}
          </button>
        </template>
        <button v-if="place && at" type="button" class="aw-primary" @click="emit('map', place.id)">
          <MapIcon class="h-[1.15em] w-[1.15em]" aria-hidden="true" />{{ t.openMap }}
        </button>
      </WebHead>

      <WebPhotos :photos="all" :language="language" class="mt-[1.4em]" @view="viewing = $event" />

      <div class="mt-[2em] grid grid-cols-[minmax(0,1fr)_22em] items-start gap-[2.6em]">
        <div class="flex flex-col gap-[2em]">
          <section v-if="summary || description">
            <h2 class="aw-h2 mb-[0.6em]">{{ t.about }}</h2>
            <p v-if="summary" class="aw-lead" :class="{ 'aw-missing': summary.missing }">{{ summary.text }}</p>
            <p v-if="description" class="aw-body mt-[0.9em]" :class="{ 'aw-missing': description.missing }">{{ description.text }}</p>
          </section>
          <section v-for="b in moreTexts" :key="b.label">
            <h2 class="aw-h2 mb-[0.6em]">{{ textHeading(b.label, t) }}</h2>
            <p v-if="b.value" class="aw-body" :class="{ 'aw-missing': b.value.missing }">{{ b.value.text }}</p>
          </section>
          <ResourceContent v-if="media.length" :model="{ ...model, title: null, blocks: media }" :wide="true" bare navigable @open="emit('open', $event)" />
        </div>

        <aside class="sticky top-[1em] flex flex-col gap-[1.6em]">
          <section v-if="at">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.onMap }}</h2>
            <div class="aw-glance relative h-[15em] overflow-hidden rounded-[1em]">
              <div class="pointer-events-none h-full">
                <GeoMapCanvas app :view="{ lat: at[0], lng: at[1], zoom: 13 }" :bounds="null" :frame="frame" fit-to-bounds :markers="markers" :colour="POI_COLOUR" height="100%" :label="`${t.map}: ${model.title?.text ?? ''}`" />
              </div>
              <button v-if="place" type="button" class="aw-pill absolute right-[0.8em] top-[0.8em] z-[500]" @click="emit('map', place.id)">
                <MapIcon class="h-[1.1em] w-[1.1em] text-[#4a1fa8]" aria-hidden="true" />{{ t.openMap }}
              </button>
            </div>
          </section>
          <section v-if="placeRow">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.where }}</h2>
            <button type="button" class="aw-row" @click="emit('open', placeRow.target)">
              <img v-if="placeRow.image" :src="placeRow.image" alt="" class="h-[3.2em] w-[3.2em] flex-none rounded-[0.6em] object-cover" />
              <span v-else class="flex h-[3.2em] w-[3.2em] flex-none items-center justify-center rounded-[0.6em] bg-[var(--t-tint)]"><MapPin class="h-[1.1em] w-[1.1em]" aria-hidden="true" /></span>
              <span class="flex min-w-0 flex-1 flex-col"><strong class="text-[0.9em]">{{ placeRow.title }}</strong><span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ placeRow.subtitle }}</span></span>
              <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </section>
          <section v-if="routes.length">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.onTheseRoutes }}</h2>
            <ul class="flex flex-col gap-[0.5em]">
              <li v-for="r in routes" :key="r.target.id">
                <button type="button" class="aw-row" @click="emit('open', r.target)">
                  <img v-if="r.image" :src="r.image" alt="" class="h-[3.2em] w-[3.2em] flex-none rounded-[0.6em] object-cover" />
                  <span v-else class="flex h-[3.2em] w-[3.2em] flex-none items-center justify-center rounded-[0.6em] bg-[#FBE9E3] text-[#D2542D]"><RouteIcon class="h-[1.1em] w-[1.1em]" aria-hidden="true" /></span>
                  <span class="flex min-w-0 flex-1 flex-col"><strong class="text-[0.9em] leading-snug">{{ r.title }}</strong><span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ r.subtitle }}</span></span>
                  <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="all" :language="language" />
  </article>
</template>
