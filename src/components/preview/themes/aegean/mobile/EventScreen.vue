<script setup lang="ts">
/*
 * An Event's page on a phone with a "Several sites in one app" style (owner design, D-143): the hero edge to edge
 * under the floating header with the kind and place and the title; a date card (the next date, with its end); About
 * (the summary as a lead, then the description); Where, with the venue and a map of it and "Open map"; See also,
 * the place, point of interest and route it belongs to; then any booking link and media. Every label follows the
 * previewed language; the dates use the Project's time zone.
 */
import { ChevronRight, MapPin, Map as MapIcon } from "lucide-vue-next";
import GeoMapCanvas from "@/components/map/GeoMapCanvas.vue";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { POI_COLOUR } from "../items";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import { useEventPage } from "../useEventPage";

const props = defineProps<{
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; map: [placeId: string] }>();

const { t, hero, summary, description, locationText, booking, media, placeId, placeTitle, venue, at, markers, frame, card, others, seeAlso } = useEventPage(props);

</script>

<template>
  <article class="pb-[1.4em]">
    <!-- Hero, edge to edge under the floating header. -->
    <header class="relative isolate flex min-h-[21em] flex-col justify-end overflow-hidden bg-[var(--t-primary)] px-[1.1em] pb-[1.3em] pt-[4.5em] text-white">
      <img v-if="hero" :src="hero.url" :alt="hero.alt" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.7),rgba(0,0,0,0)_65%)]" aria-hidden="true"></div>
      <span class="mb-[0.55em] self-start rounded-full bg-black/45 px-[0.7em] py-[0.25em] text-[0.66em] font-semibold backdrop-blur-sm">
        {{ t.event }}<template v-if="placeTitle"> · {{ placeTitle }}</template>
      </span>
      <h1 class="text-[2em] font-bold leading-[1.08] [font-family:var(--t-heading)] [text-shadow:0_2px_10px_rgba(0,0,0,0.3)] [text-wrap:balance]" :class="{ missing: model.title?.missing }">
        {{ model.title?.text ?? "" }}
      </h1>
    </header>

    <div class="flex flex-col gap-[calc(1.5em*var(--t-space))] px-[1em] pt-[1em]">
      <!-- The next date. -->
      <section v-if="card" class="flex items-center gap-[0.9em] rounded-[var(--t-radius)] bg-[#ede7fa] p-[0.75em]" :aria-label="t.dates">
        <span class="flex w-[3.4em] flex-none flex-col items-center rounded-[calc(var(--t-radius)*0.7)] bg-[#4a1fa8] py-[0.45em] text-white">
          <strong class="text-[1.45em] font-bold leading-none">{{ card.day }}</strong>
          <span class="mt-[0.2em] text-[0.62em] font-bold">{{ card.month }}</span>
          <span class="text-[0.56em] opacity-80">{{ card.year }}</span>
        </span>
        <span class="flex min-w-0 flex-col gap-[0.15em]">
          <strong class="text-[0.9em] font-bold text-[#4a1fa8]" :class="{ 'line-through': card.cancelled }">{{ card.when }}</strong>
          <span v-if="card.end" class="text-[0.74em] text-[var(--t-muted)]">{{ card.end }}</span>
          <span v-if="card.cancelled" class="text-[0.74em] font-bold text-[#b42318]">{{ t.cancelled }}</span>
        </span>
      </section>
      <section v-if="others.length">
        <h2 class="event-heading">{{ t.moreDates }}</h2>
        <ul class="flex flex-col gap-[0.3em] text-[0.8em]">
          <li v-for="o in others" :key="o.key" :class="{ 'text-[var(--t-muted)] line-through': o.cancelled }">{{ o.text }}<template v-if="o.cancelled"> · {{ t.cancelled }}</template></li>
        </ul>
      </section>

      <!-- About -->
      <section v-if="summary || description" class="flex flex-col gap-[0.6em]">
        <h2 class="event-heading !mb-0">{{ t.about }}</h2>
        <p v-if="summary" class="text-[1.12em] font-normal leading-snug [font-family:var(--t-heading)]" :class="{ missing: summary.missing }">{{ summary.text }}</p>
        <p v-if="description" class="whitespace-pre-line text-[0.82em] leading-relaxed text-[var(--t-muted)]" :class="{ missing: description.missing }">{{ description.text }}</p>
      </section>

      <a
        v-if="booking"
        :href="booking.url"
        target="_blank"
        rel="noopener"
        class="flex items-center justify-center rounded-[var(--t-radius)] bg-[var(--t-primary)] px-[1em] py-[0.8em] text-[0.9em] font-bold text-[var(--t-on-primary)]"
      >
        {{ t.book }}
      </a>

      <!-- Where -->
      <section v-if="venue || locationText || at">
        <div class="mb-[0.6em] flex items-baseline justify-between gap-[0.75em]">
          <h2 class="event-heading !mb-0">{{ t.where }}</h2>
          <span v-if="venue" class="truncate text-[0.72em] text-[var(--t-muted)]">{{ venue }}</span>
        </div>
        <p v-if="locationText" class="mb-[0.6em] text-[0.82em] leading-relaxed" :class="{ missing: locationText.missing }">{{ locationText.text }}</p>
        <div v-if="at" class="event-map relative h-[12em] overflow-hidden rounded-[var(--t-radius)]">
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
              :label="`${t.map}: ${venue}`"
            />
          </div>
          <button
            v-if="placeId"
            type="button"
            class="absolute bottom-[1.7em] left-[0.6em] z-[500] flex items-center gap-[0.4em] rounded-full bg-white px-[0.85em] py-[0.45em] text-[0.72em] font-bold text-[#4a1fa8] shadow-[0_1px_4px_rgba(0,0,0,0.18)]"
            @click="emit('map', placeId)"
          >
            <MapIcon class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ t.openMap }}
          </button>
        </div>
      </section>

      <!-- See also -->
      <section v-if="seeAlso.length">
        <h2 class="event-heading">{{ t.seeAlso }}</h2>
        <ul class="flex flex-col gap-[0.5em]">
          <li v-for="s in seeAlso" :key="`${s.target.type}:${s.target.id}`">
            <button type="button" class="event-row" @click="emit('open', s.target)">
              <span class="flex h-[2.9em] w-[3.4em] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.6)] bg-[var(--t-tint)]">
                <img v-if="s.image" :src="s.image" alt="" class="h-full w-full object-cover" />
                <MapPin v-else class="h-[1.1em] w-[1.1em] text-[var(--t-muted)]" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="truncate text-[0.86em] font-bold">{{ s.title }}</span>
                <span class="truncate text-[0.7em] text-[var(--t-muted)]">{{ s.subtitle }}</span>
              </span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <!-- Photos, audio and video, as the app draws them. -->
      <ResourceContent v-if="media.length" :model="{ ...model, title: null, blocks: media }" :wide="false" bare navigable @open="emit('open', $event)" />
    </div>
  </article>
</template>

<style scoped>
.event-heading {
  margin-bottom: 0.6em;
  font-family: var(--t-heading);
  font-size: 1.02em;
  font-weight: 700;
}
.event-row {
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
/* A glance: no buttons on the map; the credits stay. */
.event-map :deep(.leaflet-control:not(.leaflet-control-attribution)) {
  display: none;
}
/* The credits on one line, small, as in the design. */
.event-map :deep(.leaflet-control-attribution) {
  font-size: 8px;
  white-space: nowrap;
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
