<script setup lang="ts">
/*
 * An event on the web with the Aegean theme (D-148, in the look of "Κέρκυρα — web" and the phone's D-143): the
 * breadcrumb, the title with "Event · place", the photos; then the date card, the other dates, About and booking on
 * the left, and Where (its map with the green diamond and the venue) and See also beside them. The same data as the
 * phone's page (useEventPage).
 */
import { computed, ref } from "vue";
import { ChevronRight, MapPin, Map as MapIcon } from "lucide-vue-next";
import GeoMapCanvas from "@/components/map/GeoMapCanvas.vue";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { crumbsOf } from "../cards";
import { POI_COLOUR } from "../items";
import PhotoViewer from "../PhotoViewer.vue";
import { useEventPage } from "../useEventPage";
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

const { t, ctx, hero, summary, description, locationText, booking, media, placeId, placeTitle, venue, at, markers, frame, card, others, seeAlso } = useEventPage(props);
const crumbs = computed(() => (props.model.target ? crumbsOf(ctx.value, props.model.target, props.appName) : []));
/** The hero and the gallery at the top; audio and video in the page. */
const photos = computed(() => {
  const gallery = media.value.flatMap((b) => (b.type === "gallery" ? b.images : []));
  return [...(hero.value ? [hero.value] : []), ...gallery.filter((p) => p.url !== hero.value?.url)];
});
const sound = computed(() => media.value.filter((b) => b.type !== "gallery"));
const viewing = ref<number | null>(null);
</script>

<template>
  <article class="pb-[3em]">
    <div class="aw-page">
      <WebHead
        :crumbs="crumbs"
        :title="model.title?.text ?? ''"
        :missing="model.title?.missing"
        :eyebrow="[t.event, placeTitle].filter(Boolean).join(' · ')"
        @open="emit('open', $event)"
        @home="emit('home')"
      >
        <a v-if="booking" :href="booking.url" target="_blank" rel="noopener" class="aw-primary">{{ t.book }}</a>
      </WebHead>

      <WebPhotos :photos="photos" :language="language" class="mt-[1.4em]" @view="viewing = $event" />

      <div class="mt-[2em] grid grid-cols-[minmax(0,1fr)_24em] items-start gap-[2.6em]">
        <div class="flex flex-col gap-[2em]">
          <!-- When -->
          <section v-if="card" class="aw-card flex items-center gap-[1.1em] p-[1.1em]">
            <span class="flex w-[4.4em] flex-none flex-col items-center rounded-[0.7em] bg-[#4a1fa8] py-[0.55em] text-white">
              <strong class="text-[1.8em] font-bold leading-none">{{ card.day }}</strong>
              <span class="mt-[0.25em] text-[0.7em] font-bold">{{ card.month }}</span>
              <span class="text-[0.62em] opacity-80">{{ card.year }}</span>
            </span>
            <span class="flex min-w-0 flex-col gap-[0.2em]">
              <strong class="text-[1.1em] font-bold text-[#4a1fa8]" :class="{ 'line-through': card.cancelled }">{{ card.when }}</strong>
              <span v-if="card.end" class="text-[0.85em] text-[var(--t-muted)]">{{ card.end }}</span>
              <span v-if="card.cancelled" class="text-[0.85em] font-bold text-[#b42318]">{{ t.cancelled }}</span>
            </span>
          </section>
          <section v-if="others.length">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.moreDates }}</h2>
            <ul class="grid grid-cols-2 gap-x-[1.5em] gap-y-[0.35em] text-[0.88em]">
              <li v-for="o in others" :key="o.key" :class="{ 'text-[var(--t-muted)] line-through': o.cancelled }">{{ o.text }}<template v-if="o.cancelled"> · {{ t.cancelled }}</template></li>
            </ul>
          </section>
          <section v-if="summary || description">
            <h2 class="aw-h2 mb-[0.6em]">{{ t.about }}</h2>
            <p v-if="summary" class="aw-lead" :class="{ 'aw-missing': summary.missing }">{{ summary.text }}</p>
            <p v-if="description" class="aw-body mt-[0.9em]" :class="{ 'aw-missing': description.missing }">{{ description.text }}</p>
          </section>
          <ResourceContent v-if="sound.length" :model="{ ...model, title: null, blocks: sound }" :wide="true" bare navigable @open="emit('open', $event)" />
        </div>

        <aside class="sticky top-[1em] flex flex-col gap-[1.6em]">
          <section v-if="venue || locationText || at">
            <h2 class="aw-h2 mb-[0.3em] !text-[1.2em]">{{ t.where }}</h2>
            <p v-if="venue" class="mb-[0.6em] text-[0.85em] font-semibold">{{ venue }}</p>
            <p v-if="locationText" class="mb-[0.6em] text-[0.82em] leading-relaxed text-[var(--t-muted)]" :class="{ 'aw-missing': locationText.missing }">{{ locationText.text }}</p>
            <div v-if="at" class="aw-glance relative h-[15em] overflow-hidden rounded-[1em]">
              <div class="pointer-events-none h-full">
                <GeoMapCanvas app :view="{ lat: at[0], lng: at[1], zoom: 12 }" :bounds="null" :frame="frame" fit-to-bounds :markers="markers" :colour="POI_COLOUR" height="100%" :label="`${t.map}: ${venue}`" />
              </div>
              <button v-if="placeId" type="button" class="aw-pill absolute right-[0.8em] top-[0.8em] z-[500]" @click="emit('map', placeId)">
                <MapIcon class="h-[1.1em] w-[1.1em] text-[#4a1fa8]" aria-hidden="true" />{{ t.openMap }}
              </button>
            </div>
          </section>
          <section v-if="seeAlso.length">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.seeAlso }}</h2>
            <ul class="flex flex-col gap-[0.5em]">
              <li v-for="s in seeAlso" :key="`${s.target.type}:${s.target.id}`">
                <button type="button" class="aw-row" @click="emit('open', s.target)">
                  <img v-if="s.image" :src="s.image" alt="" class="h-[3.2em] w-[3.2em] flex-none rounded-[0.6em] object-cover" />
                  <span v-else class="flex h-[3.2em] w-[3.2em] flex-none items-center justify-center rounded-[0.6em] bg-[var(--t-tint)]"><MapPin class="h-[1.1em] w-[1.1em]" aria-hidden="true" /></span>
                  <span class="flex min-w-0 flex-1 flex-col"><strong class="text-[0.9em] leading-snug">{{ s.title }}</strong><span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ s.subtitle }}</span></span>
                  <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="photos" :language="language" />
  </article>
</template>
