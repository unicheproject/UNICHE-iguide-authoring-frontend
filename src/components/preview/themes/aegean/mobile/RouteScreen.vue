<script setup lang="ts">
/*
 * A Route on a phone with the "Several sites in one app" styles (owner design, DECISIONS.md D-140): the route's map
 * edge to edge under the app's floating buttons, the page as a sheet over its foot with the route's place, title and
 * four facts, About, photos, the stops in order (start and finish lettered), the guides that include it, and "Start
 * the route", which walks the stops one at a time (RouteStops, D-095). The Route's own texts, facts and stops come
 * from the model (the live form in the editor); its Category, place and guides from the saved content. Every label
 * follows the previewed language (strings.ts).
 */
import { computed, ref } from "vue";
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, MapPin, Navigation, Route as RouteIcon, X } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker } from "@/components/map/GeoMapCanvas.vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import type { PreviewModel, PreviewRouteStop, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { textHeading } from "../content";
import { STOP_COLOUR } from "../items";
import { useRoutePage } from "../useRoutePage";

const props = defineProps<{
  model: PreviewModel;
  routeId: string;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const { t, hero, routeBlock, stops, about, moreTexts, photos, placeTitle, guides, stats, last, badge, isEnd, stopRows, showMap, markers, lines, frame, view } = useRoutePage(props);

function openStop(key: string) {
  const target = stops.value[Number(key)]?.target;
  if (target) emit("open", target);
}

/** What the screen shows: the page, the whole map, or the walk through the stops. */
const mode = ref<"page" | "map" | "walk">("page");
const walking = ref<number | null>(null);
function start() {
  walking.value = 0;
  mode.value = "walk";
}
function onWalking(index: number | null) {
  walking.value = index;
  if (index === null) mode.value = "page";
}
defineExpose({ mode, openMap: () => (mode.value = "map") });

// The walk, in the page's own look (D-143): the map behind the header with the current stop marked, then the stop.
const walkStop = computed(() => (walking.value === null ? null : (stops.value[walking.value] ?? null)));
const walkMarkers = computed<CanvasMarker[]>(() => markers.value.map((m) => ({ ...m, selected: Number(m.key) === walking.value })));
const walkNote = computed(() => (walking.value === null ? "" : (stopRows.value[walking.value]?.subtitle ?? "")));
const directions = (s: PreviewRouteStop) => `https://www.openstreetmap.org/directions?route=%3B${s.lat}%2C${s.lng}`;
function walkTo(index: number | null) {
  onWalking(index);
}
</script>

<template>
  <!-- The whole map. -->
  <div v-if="mode === 'map' && showMap" class="flex min-h-full flex-col pt-[4.4em]">
    <div class="px-[1.1em] pb-[0.7em]">
      <button type="button" class="flex items-center gap-[0.4em] font-bold text-[var(--t-accent)]" @click="mode = 'page'">
        <ArrowLeft class="h-[1.1em] w-[1.1em] rtl:-scale-x-100" aria-hidden="true" />{{ t.closeMap }}
      </button>
    </div>
    <GeoMapCanvas
      app
      :view="view"
      :bounds="null"
      :frame="frame"
      fit-to-bounds
      :markers="markers"
      :lines="lines"
      :colour="STOP_COLOUR"
      height="30em"
      :label="`${t.routeMap}: ${model.title?.text ?? ''}`"
      @marker-click="openStop"
    />
  </div>

  <!-- The walk, one stop at a time: the route's map behind the header, the stop as a sheet over its foot. -->
  <section v-else-if="mode === 'walk' && walkStop && walking !== null" class="flex min-h-full flex-col" :aria-label="t.stopOf(walking + 1, stops.length)">
    <div v-if="showMap" class="route-top relative h-[17em] flex-none overflow-hidden bg-[var(--t-tint)]">
      <GeoMapCanvas
        app
        :view="view"
        :bounds="null"
        :frame="frame"
        :frame-padding="{ top: 72, right: 32, bottom: 44, left: 32 }"
        fit-to-bounds
        :markers="walkMarkers"
        :lines="lines"
        :colour="STOP_COLOUR"
        height="100%"
        :label="`${t.routeMap}: ${model.title?.text ?? ''}`"
        @marker-click="(key: string) => walkTo(Number(key))"
      />
    </div>
    <div v-else class="h-[4.4em] flex-none" aria-hidden="true"></div>

    <div class="relative z-[1] flex flex-1 flex-col gap-[0.9em] rounded-t-[1.3em] bg-[var(--t-bg)] px-[1em] pt-[1em]" :class="{ '-mt-[1.3em]': showMap }">
      <!-- Close, and how far along. -->
      <div class="flex items-center gap-[0.75em]">
        <button
          type="button"
          class="flex h-[2.3em] w-[2.3em] flex-none items-center justify-center rounded-full bg-[var(--t-surface,#fff)] shadow-[0_1px_4px_rgba(0,0,0,0.12)]"
          :aria-label="t.close"
          @click="walkTo(null)"
        >
          <X class="h-[1.05em] w-[1.05em]" aria-hidden="true" />
        </button>
        <div class="min-w-0 flex-1">
          <p class="text-[0.7em] font-bold uppercase tracking-[0.08em] text-[var(--t-secondary)]" aria-live="polite">{{ t.stopOf(walking + 1, stops.length) }}</p>
          <div class="mt-[0.35em] flex gap-[0.2em]" aria-hidden="true">
            <span
              v-for="(_, i) in stops"
              :key="i"
              class="h-[0.28em] flex-1 rounded-full"
              :style="{ background: i <= walking ? (isEnd(i) ? ROUTE_COLOUR : 'var(--t-primary)') : 'var(--t-border)' }"
            ></span>
          </div>
        </div>
      </div>

      <article class="flex flex-col gap-[0.55em]" :class="{ 'opacity-60': walkStop.muted }">
        <div class="flex items-center gap-[0.7em]">
          <span
            class="flex h-[2em] min-w-[2em] flex-none items-center justify-center rounded-full px-[0.3em] text-[0.85em] font-bold text-white"
            :style="{ background: isEnd(walking) ? ROUTE_COLOUR : STOP_COLOUR }"
            aria-hidden="true"
          >{{ badge(walking) }}</span>
          <span class="min-w-0 text-[0.74em] font-semibold text-[var(--t-muted)]">{{ walkNote }}</span>
        </div>
        <h2 class="text-[1.55em] font-bold leading-[1.1] [font-family:var(--t-heading)] [text-wrap:balance]">{{ walkStop.title }}</h2>
        <img v-if="walkStop.image" :src="walkStop.image.url" :alt="walkStop.image.alt" class="max-h-[11em] w-full rounded-[var(--t-radius)] object-cover" />
        <p v-if="walkStop.note" class="text-[0.95em] font-normal leading-snug [font-family:var(--t-heading)]">{{ walkStop.note }}</p>
        <p v-if="walkStop.text" class="whitespace-pre-line text-[0.84em] leading-relaxed text-[var(--t-muted)]" :class="{ missing: walkStop.text.missing }">{{ walkStop.text.text }}</p>
        <div class="mt-[0.2em] flex flex-wrap gap-[0.5em]">
          <button
            v-if="walkStop.target"
            type="button"
            class="inline-flex items-center gap-[0.35em] rounded-full bg-[var(--t-tint)] px-[1em] py-[0.45em] text-[0.78em] font-bold"
            @click="emit('open', walkStop.target)"
          >
            {{ t.viewDetails }}<ChevronRight class="h-[1em] w-[1em] rtl:-scale-x-100" aria-hidden="true" />
          </button>
          <a
            v-if="walkStop.lat !== null && walkStop.lng !== null && !routeBlock?.indoor"
            :href="directions(walkStop)"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-[0.35em] rounded-full px-[1em] py-[0.45em] text-[0.78em] font-bold text-[var(--t-text)] no-underline shadow-[0_0_0_1px_var(--t-border)]"
          >
            <Navigation class="h-[1em] w-[1em]" aria-hidden="true" />{{ t.directions }}
          </a>
        </div>
      </article>

      <div class="sticky bottom-0 mt-auto flex gap-[0.6em] bg-[var(--t-bg)] pb-[0.9em] pt-[0.7em]">
        <button
          type="button"
          class="inline-flex flex-1 items-center justify-center gap-[0.4em] rounded-[calc(var(--t-radius)*0.8)] bg-[var(--t-surface,#fff)] px-[1em] py-[0.8em] text-[0.88em] font-bold shadow-[0_0_0_1px_var(--t-border)] disabled:opacity-40"
          :disabled="walking === 0"
          @click="walkTo(walking - 1)"
        >
          <ArrowLeft class="h-[1em] w-[1em] rtl:-scale-x-100" aria-hidden="true" />{{ t.previous }}
        </button>
        <button
          type="button"
          class="inline-flex flex-[1.4] items-center justify-center gap-[0.4em] rounded-[calc(var(--t-radius)*0.8)] bg-[var(--t-primary)] px-[1em] py-[0.8em] text-[0.88em] font-bold text-[var(--t-on-primary)]"
          @click="walkTo(walking < last ? walking + 1 : null)"
        >
          {{ walking < last ? t.next : t.finish }}<ArrowRight v-if="walking < last" class="h-[1em] w-[1em] rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>

  <article v-else class="pb-[1.2em]">
    <!-- The route's map at the top, else its image. -->
    <div class="route-top relative h-[26em] overflow-hidden bg-[var(--t-tint)]">
      <div v-if="showMap" class="pointer-events-none h-full">
        <GeoMapCanvas
          app
          :view="view"
          :bounds="null"
          :frame="frame"
          :frame-padding="{ top: 72, right: 32, bottom: 44, left: 32 }"
          fit-to-bounds
          :markers="markers"
          :lines="lines"
          :colour="STOP_COLOUR"
          height="100%"
          :label="`${t.routeMap}: ${model.title?.text ?? ''}`"
        />
      </div>
      <img v-else-if="hero" :src="hero.url" :alt="hero.alt" class="h-full w-full object-cover" />
      <RouteIcon v-else class="absolute left-1/2 top-1/2 h-[2em] w-[2em] -translate-x-1/2 -translate-y-1/2 text-[var(--t-muted)]" aria-hidden="true" />
    </div>

    <!-- The page, as a sheet over the map's foot. -->
    <div class="relative -mt-[1.3em] flex flex-col gap-[calc(1.5em*var(--t-space))] rounded-t-[1.3em] bg-[var(--t-bg)] px-[1em] pt-[1.1em]">
      <header>
        <span class="inline-block rounded-full bg-[var(--t-tint)] px-[0.7em] py-[0.2em] text-[0.66em] font-semibold text-[var(--t-accent)]">
          {{ t.route }}<template v-if="placeTitle"> · {{ placeTitle }}</template>
        </span>
        <h1 class="mt-[0.4em] text-[1.75em] font-bold leading-[1.1] [font-family:var(--t-heading)] [text-wrap:balance]" :class="{ missing: model.title?.missing }">
          {{ model.title?.text ?? "Untitled route" }}
        </h1>
      </header>

      <ul v-if="stats.length" class="-mt-[0.4em] grid grid-cols-2 gap-[0.5em]">
        <li v-for="s in stats" :key="s.label" class="route-card px-[0.8em] py-[0.6em]">
          <strong class="block truncate text-[1.1em] font-bold leading-tight" :style="{ color: s.tone }">{{ s.value }}</strong>
          <span class="text-[0.68em] text-[var(--t-muted)]">{{ s.label }}</span>
        </li>
      </ul>

      <section v-if="about">
        <h2 class="route-heading mb-[0.4em]">{{ t.about }}</h2>
        <p class="whitespace-pre-line text-[0.86em] leading-relaxed text-[var(--t-accent)]" :class="{ missing: about.missing }">{{ about.text }}</p>
      </section>

      <section v-if="photos.length">
        <div class="route-head">
          <h2 class="route-heading">{{ t.photos }}</h2>
          <span class="text-[0.72em] text-[var(--t-muted)]">{{ photos.length }}</span>
        </div>
        <div class="route-rail">
          <img
            v-for="p in photos"
            :key="p.url"
            :src="p.url"
            :alt="p.alt"
            class="h-[9em] flex-none snap-start rounded-[var(--t-radius)] object-cover"
            :class="photos.length > 1 ? 'w-[72%]' : 'w-full'"
          />
        </div>
      </section>

      <section v-if="stops.length">
        <div class="route-head">
          <h2 class="route-heading">{{ t.stopsLabel }}</h2>
          <span class="text-[0.72em] font-semibold text-[var(--t-secondary)]">{{ t.stopsInOrder(stops.length) }}</span>
        </div>
        <ol class="flex flex-col gap-[0.5em]">
          <li v-for="(r, i) in stopRows" :key="i">
            <button type="button" class="route-card route-row" :class="{ 'opacity-60': r.stop.muted }" :disabled="!r.stop.target" @click="r.stop.target && emit('open', r.stop.target)">
              <span class="relative flex h-[3.3em] w-[3.3em] flex-none items-center justify-center overflow-visible">
                <span class="flex h-full w-full items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.7)] bg-[var(--t-tint)]">
                  <img v-if="r.stop.image" :src="r.stop.image.url" alt="" class="h-full w-full object-cover" />
                  <MapPin v-else class="h-[1.2em] w-[1.2em] text-[var(--t-muted)]" aria-hidden="true" />
                </span>
                <span
                  class="absolute -left-[0.35em] -top-[0.35em] flex h-[1.45em] min-w-[1.45em] items-center justify-center rounded-full px-[0.2em] text-[0.68em] font-bold text-white ring-2 ring-[var(--t-surface,var(--t-bg))]"
                  :style="{ background: r.end ? ROUTE_COLOUR : 'var(--t-primary)' }"
                  aria-hidden="true"
                >{{ r.badge }}</span>
              </span>
              <span class="flex min-w-0 flex-1 flex-col text-start">
                <span class="line-clamp-2 text-[0.84em] font-bold leading-snug">{{ r.stop.title }}</span>
                <span class="mt-[0.2em] truncate text-[0.7em] text-[var(--t-muted)]">{{ r.subtitle }}</span>
              </span>
              <ChevronRight v-if="r.stop.target" class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ol>
      </section>

      <section v-for="b in moreTexts" :key="b.type === 'text' ? b.label : ''">
        <template v-if="b.type === 'text' && b.value">
          <h2 class="route-heading mb-[0.4em]">{{ textHeading(b.label, t) }}</h2>
          <p class="whitespace-pre-line text-[0.86em] leading-relaxed" :class="{ missing: b.value.missing }">{{ b.value.text }}</p>
        </template>
      </section>

      <section v-if="guides.length">
        <h2 class="route-heading mb-[0.6em]">{{ t.inGuide }}</h2>
        <ul class="flex flex-col gap-[0.5em]">
          <li v-for="g in guides" :key="g.target.id">
            <button type="button" class="route-card route-row" @click="emit('open', g.target)">
              <span class="flex h-[3em] w-[3em] flex-none items-center justify-center rounded-[calc(var(--t-radius)*0.7)] bg-[var(--t-tint)]">
                <BookOpen class="h-[1.2em] w-[1.2em] text-[var(--t-muted)]" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col text-start">
                <span class="line-clamp-2 text-[0.84em] font-bold leading-snug">{{ g.title }}</span>
                <span class="mt-[0.2em] truncate text-[0.7em] text-[var(--t-muted)]">{{ [t.guide, ...g.includes].join(" · ") }}</span>
              </span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <button
        v-if="stops.length"
        type="button"
        class="flex w-full items-center justify-center gap-[0.5em] rounded-[var(--t-radius)] bg-[var(--t-primary)] px-[1em] py-[0.85em] text-[0.92em] font-bold text-[var(--t-on-primary)]"
        @click="start"
      >
        {{ t.startRoute }}<ArrowRight class="h-[1.05em] w-[1.05em] rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </div>
  </article>
</template>

<style scoped>
.route-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.6em;
  margin-bottom: 0.6em;
}
.route-heading {
  font-family: var(--t-heading);
  font-size: 1.05em;
  font-weight: 700;
}
.route-rail {
  display: flex;
  gap: 0.6em;
  margin-inline: -1em;
  padding: 0 1em 0.3em;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.route-card {
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.07);
}
.route-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75em;
  padding: 0.55em 0.7em 0.55em 0.55em;
}
button.route-card:not(:disabled):hover {
  box-shadow: 0 0 0 1px var(--t-primary);
}
/* A glance at the map: no zoom, locate or fullscreen buttons; the credits stay. */
.route-top :deep(.leaflet-control:not(.leaflet-control-attribution)) {
  display: none;
}
/* The credits stay in sight above the sheet that overlaps the map's foot. */
.route-top :deep(.leaflet-bottom) {
  bottom: 1.4em;
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
