<script setup lang="ts">
/*
 * A route on the web with the Aegean theme (D-148, in the look of "Κέρκυρα — web" and the phone's D-140): the
 * breadcrumb, the title with "Route · place", its four facts as the place page's count cards, the photos; then About,
 * "Before you start" and the stops in order (start and finish lettered, each opening its point) on the left, and the
 * route's map and the guides that include it beside them. No walk: that is for the phone. The same data as the
 * phone's page (useRoutePage).
 */
import { computed, ref } from "vue";
import { BookOpen, ChevronRight, MapPin } from "lucide-vue-next";
import GeoMapCanvas from "@/components/map/GeoMapCanvas.vue";
import { ROUTE_COLOUR } from "@/components/map/mapStyle";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { crumbsOf } from "../cards";
import { textHeading } from "../content";
import { STOP_COLOUR } from "../items";
import PhotoViewer from "../PhotoViewer.vue";
import { useRoutePage } from "../useRoutePage";
import WebHead from "./WebHead.vue";
import WebPhotos from "./WebPhotos.vue";
import "./web.css";

const props = defineProps<{
  model: PreviewModel;
  routeId: string;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
  appName: string;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: [] }>();

const { t, ctx, hero, stops, about, moreTexts, photos, placeTitle, guides, stats, stopRows, showMap, markers, lines, frame, view } = useRoutePage(props);
const crumbs = computed(() => crumbsOf(ctx.value, { type: "ROUTE", id: props.routeId }, props.appName));
const all = computed(() => [...(hero.value ? [hero.value] : []), ...photos.value.filter((p) => p.url !== hero.value?.url)]);
const viewing = ref<number | null>(null);
function openStop(key: string) {
  const target = stops.value[Number(key)]?.target;
  if (target) emit("open", target);
}
</script>

<template>
  <article class="pb-[3em]">
    <div class="aw-page">
      <WebHead
        :crumbs="crumbs"
        :title="model.title?.text ?? ''"
        :missing="model.title?.missing"
        :eyebrow="[t.route, placeTitle].filter(Boolean).join(' · ')"
        @open="emit('open', $event)"
        @home="emit('home')"
      />

      <div v-if="stats.length" class="mt-[1.1em] grid gap-[0.8em]" :style="{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }">
        <div v-for="s in stats" :key="s.label" class="aw-card flex flex-col gap-[0.25em] px-[1.1em] py-[0.85em]">
          <strong class="truncate text-[1.2em] font-bold leading-tight" :style="{ color: s.tone }">{{ s.value }}</strong>
          <span class="text-[0.76em] text-[var(--t-muted)]">{{ s.label }}</span>
        </div>
      </div>

      <WebPhotos :photos="all" :language="language" class="mt-[1.4em]" @view="viewing = $event" />

      <div class="mt-[2em] grid grid-cols-[minmax(0,1fr)_24em] items-start gap-[2.6em]">
        <div class="flex flex-col gap-[2em]">
          <section v-if="about">
            <h2 class="aw-h2 mb-[0.6em]">{{ t.about }}</h2>
            <p class="aw-body" :class="{ 'aw-missing': about.missing }">{{ about.text }}</p>
          </section>
          <section v-for="b in moreTexts" :key="b.type === 'text' ? b.label : ''">
            <template v-if="b.type === 'text' && b.value">
              <h2 class="aw-h2 mb-[0.6em]">{{ textHeading(b.label, t) }}</h2>
              <p class="aw-body" :class="{ 'aw-missing': b.value.missing }">{{ b.value.text }}</p>
            </template>
          </section>
          <section v-if="stopRows.length">
            <h2 class="aw-h2 mb-[0.8em]">{{ t.stopsInOrder(stopRows.length) }}</h2>
            <ol class="flex flex-col gap-[0.55em]">
              <li v-for="(r, i) in stopRows" :key="i">
                <button type="button" class="aw-row" :class="{ 'opacity-60': r.stop.muted }" :disabled="!r.stop.target" @click="r.stop.target && emit('open', r.stop.target)">
                  <span
                    class="flex h-[2em] w-[2em] flex-none items-center justify-center rounded-full text-[0.8em] font-bold text-white"
                    :style="{ background: r.end ? ROUTE_COLOUR : STOP_COLOUR }"
                    aria-hidden="true"
                    >{{ r.badge }}</span
                  >
                  <img v-if="r.stop.image" :src="r.stop.image.url" :alt="r.stop.image.alt" class="h-[3.4em] w-[4.6em] flex-none rounded-[0.6em] object-cover" />
                  <span class="flex min-w-0 flex-1 flex-col gap-[0.15em]">
                    <strong class="text-[0.95em] leading-snug">{{ r.stop.title }}</strong>
                    <span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ r.subtitle }}</span>
                    <span v-if="r.stop.note" class="text-[0.8em] leading-snug text-[var(--t-text)]">{{ r.stop.note }}</span>
                  </span>
                  <ChevronRight v-if="r.stop.target" class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            </ol>
          </section>
        </div>

        <aside class="sticky top-[1em] flex flex-col gap-[1.6em]">
          <section v-if="showMap">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.routeMap }}</h2>
            <div class="aw-glance h-[22em] overflow-hidden rounded-[1em]">
              <GeoMapCanvas
                app
                :view="view"
                :bounds="null"
                :frame="frame"
                :frame-padding="{ top: 30, right: 30, bottom: 30, left: 30 }"
                fit-to-bounds
                :markers="markers.map((m) => ({ ...m, colour: m.colour ?? STOP_COLOUR }))"
                :lines="lines"
                height="100%"
                :label="`${t.routeMap}: ${model.title?.text ?? ''}`"
                @marker-click="openStop"
              />
            </div>
          </section>
          <section v-if="guides.length">
            <h2 class="aw-h2 mb-[0.6em] !text-[1.2em]">{{ t.inGuide }}</h2>
            <ul class="flex flex-col gap-[0.5em]">
              <li v-for="g in guides" :key="g.target.id">
                <button type="button" class="aw-row" @click="emit('open', g.target)">
                  <span class="flex h-[3em] w-[3em] flex-none items-center justify-center rounded-[0.6em] bg-[var(--t-tint)]"><BookOpen class="h-[1.1em] w-[1.1em]" aria-hidden="true" /></span>
                  <span class="flex min-w-0 flex-1 flex-col"><strong class="text-[0.9em] leading-snug">{{ g.title }}</strong><span class="truncate text-[0.75em] text-[var(--t-muted)]">{{ g.includes.join(" · ") }}</span></span>
                  <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </section>
          <p v-if="!showMap && !guides.length && placeTitle" class="flex items-center gap-[0.4em] text-[0.85em] text-[var(--t-muted)]"><MapPin class="h-[1em] w-[1em]" aria-hidden="true" />{{ placeTitle }}</p>
        </aside>
      </div>
    </div>
    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="all" :language="language" />
  </article>
</template>
