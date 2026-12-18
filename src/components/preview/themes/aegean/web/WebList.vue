<script setup lang="ts">
/*
 * A place's "All (n) ›" page on the web with the Aegean theme (D-148, in the look of "Κέρκυρα — web"): the
 * breadcrumb to the place, the kind as the title with how many, Category chips for points of interest and routes,
 * then the place page's cards in a grid (points four to a row, routes and events three, guides two); photos open
 * full screen.
 */
import { computed, ref, watch } from "vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewImage, PreviewTarget } from "@/workspace/preview";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { categoriesOf, crumbsOf, regionCards } from "../cards";
import PhotoViewer from "../PhotoViewer.vue";
import WebCard from "./WebCard.vue";
import WebHead from "./WebHead.vue";
import "./web.css";

const props = defineProps<{
  view: "pois" | "routes" | "guides" | "events" | "photos";
  placeId: string;
  ctx: PreviewContext;
  appName: string;
  /** The place's own photos, for the photos page. */
  photos: PreviewImage[];
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: [] }>();

const t = computed(() => previewStrings(props.ctx.language));
const cards = computed(() => regionCards(props.ctx, props.placeId));
const placeTarget = computed<PreviewTarget>(() => ({ type: "PLACE", id: props.placeId }));
const crumbs = computed(() => [
  ...crumbsOf(props.ctx, placeTarget.value, props.appName),
  { label: titleOf(props.ctx, placeTarget.value), target: placeTarget.value },
]);
const heading = computed(() => ({ pois: t.value.poisLong, routes: t.value.routes, guides: t.value.guides, events: t.value.events, photos: t.value.photos })[props.view]);
const count = computed(() =>
  props.view === "photos"
    ? t.value.photosN(props.photos.length)
    : props.view === "pois"
      ? t.value.poisN(cards.value.pois.length)
      : props.view === "routes"
        ? t.value.routesN(cards.value.routes.length)
        : props.view === "guides"
          ? t.value.guidesN(cards.value.guides.length)
          : t.value.eventsN(cards.value.events.length),
);
const intro = computed(() => ({ pois: null, routes: t.value.routesIntro, guides: t.value.guidesIntro, events: t.value.eventsIntro, photos: null })[props.view]);

const filter = ref<string | null>(null);
watch(() => props.view, () => (filter.value = null));
const chips = computed(() => (props.view === "pois" ? categoriesOf(cards.value.pois) : props.view === "routes" ? categoriesOf(cards.value.routes) : []));
const pois = computed(() => cards.value.pois.filter((c) => !filter.value || c.categoryId === filter.value));
const routes = computed(() => cards.value.routes.filter((c) => !filter.value || c.categoryId === filter.value));
const viewing = ref<number | null>(null);
</script>

<template>
  <article class="pb-[3em]">
    <div class="aw-page">
      <WebHead :crumbs="crumbs" :title="heading" :eyebrow="[count, intro].filter(Boolean).join(' · ')" @open="emit('open', $event)" @home="emit('home')" />

      <div v-if="chips.length > 1" class="mt-[1.2em] flex flex-wrap gap-[0.5em]" role="group" :aria-label="t.categoryLabel">
        <button
          v-for="c in [{ id: null, name: t.all, n: view === 'pois' ? cards.pois.length : cards.routes.length }, ...chips]"
          :key="c.id ?? 'all'"
          type="button"
          class="flex h-[2.25em] items-center gap-[0.4em] rounded-full border px-[0.85em] text-[0.8em] font-semibold"
          :class="filter === c.id ? 'border-[#14213D] bg-[#14213D] text-white' : 'border-[#DDD6C8] bg-white text-[#14213D]'"
          :aria-pressed="filter === c.id"
          @click="filter = c.id"
        >
          {{ c.name }}<span class="opacity-70">{{ c.n }}</span>
        </button>
      </div>

      <div class="mt-[1.4em]">
        <div v-if="view === 'pois'" class="grid grid-cols-4 gap-[1em]">
          <WebCard v-for="c in pois" :key="c.target.id" kind="poi" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
        <div v-else-if="view === 'routes'" class="grid grid-cols-3 gap-[1em]">
          <WebCard v-for="c in routes" :key="c.target.id" kind="route" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
        <div v-else-if="view === 'guides'" class="grid grid-cols-2 gap-[1em]">
          <WebCard v-for="c in cards.guides" :key="c.target.id" kind="guide" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
        <div v-else-if="view === 'events'" class="grid grid-cols-3 gap-[1em]">
          <WebCard v-for="c in cards.events" :key="c.target.id" kind="event" :card="c" :language="ctx.language" @open="emit('open', $event)" />
        </div>
        <div v-else class="grid grid-cols-3 gap-[0.8em]">
          <button v-for="(p, i) in photos" :key="p.url" type="button" class="aspect-[4/3] overflow-hidden rounded-[1em]" :aria-label="t.photoOf(i + 1, photos.length)" @click="viewing = i">
            <img :src="p.url" :alt="p.alt" class="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]" />
          </button>
        </div>
        <p
          v-if="(view === 'pois' && !pois.length) || (view === 'routes' && !routes.length) || (view === 'guides' && !cards.guides.length) || (view === 'events' && !cards.events.length) || (view === 'photos' && !photos.length)"
          class="text-[0.9em] text-[var(--t-muted)]"
        >
          {{ t.nothingHere }}
        </p>
      </div>
    </div>
    <PhotoViewer v-if="viewing !== null" v-model:index="viewing" :photos="photos" :language="ctx.language" />
  </article>
</template>
