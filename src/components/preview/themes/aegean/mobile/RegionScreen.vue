<script setup lang="ts">
/*
 * The region home of the "Several sites in one app" styles (Aegean Network and its kind; owner design, DECISIONS.md
 * D-138), on a phone: a Place opened as one region of the network. The hero runs edge to edge under the app's header
 * with the title over it; then what the region holds (counts), its summary and description, photos, its points of
 * interest and guides as carousels, its routes and events as lists, and its map, with "Open map" kept at the foot.
 * The Place's own texts and media come from the model, so the editor's unsaved form shows; what the region holds
 * comes from the saved content (drafts included where the preview shows them).
 */
import { computed, ref } from "vue";
import { BookOpen, ChevronLeft, ChevronRight, Clock, MapPin, Map as MapIcon, Route as RouteIcon } from "lucide-vue-next";
import GeoMapCanvas, { type CanvasMarker } from "@/components/map/GeoMapCanvas.vue";
import type { PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { cardImage, summaryOf, titleMissing, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { categoryName as categoryOf, guideIncludes, regionContent, textHeading } from "../content";
import { POI_COLOUR } from "../items";
import RegionMap from "./RegionMap.vue";
import RegionSearch from "./RegionSearch.vue";
import { previewStrings } from "@/components/preview/strings";

const props = defineProps<{
  model: PreviewModel;
  placeId: string;
  /** The region home, its points of interest, or its whole map. */
  view?: "home" | "pois" | "routes" | "guides" | "events" | "photos" | "map";
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
  /** The map's search, typed in the floating header. */
  mapQuery?: string;
  /** The region home's search, typed in the floating header (D-147). */
  homeQuery?: string;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; navigate: [view: "pois" | "routes" | "guides" | "events" | "photos" | "map"] }>();

const t = computed(() => previewStrings(props.language));
const ctx = computed<PreviewContext>(() => ({
  data: props.data,
  language: props.language,
  defaultLanguage: props.defaultLanguage,
  timeZone: props.timeZone,
}));

// The Place's own parts, from the model (the live form in an editor). ------------------------------------------------

const hero = computed(() => props.model.blocks.find((b) => b.type === "hero"));
const textOf = (label: string): PreviewText => {
  const b = props.model.blocks.find((x) => x.type === "text" && x.label === label);
  return b && b.type === "text" ? b.value : null;
};
const summary = computed(() => textOf("Summary"));
const description = computed(() => textOf("Description"));
const moreTexts = computed(() =>
  props.model.blocks.filter((b) => b.type === "text" && b.label !== "Summary" && b.label !== "Description" && b.value),
);
const photos = computed(() => props.model.blocks.flatMap((b) => (b.type === "gallery" ? b.images : [])));
const mapBlock = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "map");
  return b && b.type === "map" ? b : null;
});

const place = computed(() => props.data.places.find((p) => p.id === props.placeId) ?? null);
const parentTitle = computed(() =>
  place.value?.parentPlaceId ? titleOf(ctx.value, { type: "PLACE", id: place.value.parentPlaceId }) : null,
);

// What the region holds, from the saved content: the Place and every place inside it. -------------------------------

const content = computed(() => regionContent(props.data, props.placeId));
const pois = computed(() => content.value.pois);
const routes = computed(() => content.value.routes);
const guides = computed(() => content.value.guides);
const events = computed(() => content.value.events);

const counts = computed(() =>
  [
    { n: pois.value.length, label: t.value.poisLong, tone: "var(--t-accent)" },
    { n: routes.value.length, label: t.value.routes, tone: "var(--t-secondary)" },
    { n: guides.value.length, label: t.value.guides, tone: "var(--t-text)" },
    { n: events.value.length, label: t.value.events, tone: "var(--t-accent)" },
  ].filter((c) => c.n > 0),
);

/** A Category's name in the preview language, else the default one. */
const categoryName = (id: string | null) => categoryOf(props.data, id, props.language, props.defaultLanguage);
const number = (n: number) => new Intl.NumberFormat(props.language ?? undefined, { maximumFractionDigits: 1 }).format(n);

const card = (target: PreviewTarget) => ({
  target,
  title: titleOf(ctx.value, target),
  titleMissing: titleMissing(ctx.value, target),
  summary: summaryOf(ctx.value, target),
  image: cardImage(ctx.value, target),
});

const SHOWN = 6;
const allPoiCards = computed(() => pois.value.map((p) => ({ ...card({ type: "POI", id: p.id }), categoryId: p.categoryId, category: categoryName(p.categoryId) })));
const poiCards = computed(() => allPoiCards.value.slice(0, SHOWN));

// The points-of-interest page: filter chips by Category, in the order they first appear. ----------------------------

/** The Categories of a list, each with how many items it holds. */
function chipsOf(list: { categoryId: string | null; category: string | null }[]) {
  const seen = new Map<string, { id: string; name: string; n: number }>();
  for (const c of list) {
    if (!c.categoryId || !c.category) continue;
    const entry = seen.get(c.categoryId) ?? { id: c.categoryId, name: c.category, n: 0 };
    entry.n++;
    seen.set(c.categoryId, entry);
  }
  return [...seen.values()];
}
const poiFilter = ref<string | null>(null);
const poiCategories = computed(() => chipsOf(allPoiCards.value));
const filteredPois = computed(() => (poiFilter.value ? allPoiCards.value.filter((c) => c.categoryId === poiFilter.value) : allPoiCards.value));
/** "Beaches, settlements and hikes.": the Categories in a sentence. */
const poiIntro = computed(() => {
  const names = poiCategories.value.map((c, i) => (i ? c.name.toLocaleLowerCase(props.language ?? undefined) : c.name));
  if (!names.length) return null;
  return `${names.length > 1 ? `${names.slice(0, -1).join(", ")} ${t.value.and} ${names[names.length - 1]}` : names[0]}.`;
});
const allRouteCards = computed(() =>
  routes.value.map((r) => ({
    ...card({ type: "ROUTE", id: r.id }),
    categoryId: r.categoryId,
    category: categoryName(r.categoryId),
    km: r.distanceMeters !== null ? `${number(r.distanceMeters / 1000)} ${t.value.km}` : null,
    stops: r.stops.length ? t.value.stopsCount(r.stops.length) : null,
    facts: [
      t.value.route,
      r.distanceMeters !== null ? `${number(r.distanceMeters / 1000)} ${t.value.km}` : null,
      r.stops.length ? t.value.stopsCount(r.stops.length) : null,
    ]
      .filter((f): f is string => !!f)
      .join(" · "),
  })),
);
const routeRows = computed(() => allRouteCards.value.slice(0, 3));

// The routes page: the same chips by Category.
const routeFilter = ref<string | null>(null);
const routeCategories = computed(() => chipsOf(allRouteCards.value));
const filteredRoutes = computed(() => (routeFilter.value ? allRouteCards.value.filter((c) => c.categoryId === routeFilter.value) : allRouteCards.value));
/** What a guide points at, counted once each: "6 points", "1 route", "1 event". */
const guideCards = computed(() =>
  guides.value.map((g) => {
    return { ...card({ type: "GUIDE", id: g.id }), includes: guideIncludes(g, t.value) };
  }),
);

// Events by their next occurrence, soonest first. ---------------------------------------------------------------------

const dateParts = (iso: string) => {
  const date = new Date(iso);
  const zone = props.timeZone ?? undefined;
  const lang = props.language ?? undefined;
  return {
    day: new Intl.DateTimeFormat(lang, { day: "numeric", timeZone: zone }).format(date),
    month: new Intl.DateTimeFormat(lang, { month: "short", timeZone: zone }).format(date).replace(".", ""),
    time: new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(date),
    weekday: new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: zone }).format(date),
    /** The month on its own ("Ιούνιος"), with the year when it is not this one: the events page's headings. */
    monthHeading: new Intl.DateTimeFormat(lang, {
      month: "long",
      year: new Date().getFullYear() === Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: zone }).format(date)) ? undefined : "numeric",
      timeZone: zone,
    }).format(date),
  };
};
const allEventRows = computed(() => {
  const now = Date.now();
  return events.value
    .map((e) => {
      const sorted = [...e.occurrences].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      const next = sorted.find((o) => Date.parse(o.startsAt) >= now) ?? sorted[sorted.length - 1];
      return { event: e, next };
    })
    .sort((a, b) => (a.next ? Date.parse(a.next.startsAt) : Infinity) - (b.next ? Date.parse(b.next.startsAt) : Infinity))
    .map(({ event, next }) => ({
      ...card({ type: "EVENT", id: event.id }),
      when: next ? dateParts(next.startsAt) : null,
      // Where it happens: its point of interest, else its place.
      where: event.poiId
        ? titleOf(ctx.value, { type: "POI", id: event.poiId })
        : event.placeId
          ? titleOf(ctx.value, { type: "PLACE", id: event.placeId })
          : null,
    }));
});
const eventRows = computed(() => allEventRows.value.slice(0, 4));
/** The events page: rows under their month, soonest first; an event without a date goes last. */
const eventMonths = computed(() => {
  const months: { heading: string; rows: typeof allEventRows.value }[] = [];
  for (const row of allEventRows.value) {
    const heading = row.when?.monthHeading ?? "—";
    const last = months[months.length - 1];
    if (last?.heading === heading) last.rows.push(row);
    else months.push({ heading, rows: [row] });
  }
  return months;
});

// The map: a glance with the pins, and the whole visitor map behind "Open map". ------------------------------------

const markers = computed<CanvasMarker[]>(() => {
  const m = mapBlock.value;
  if (!m) return [];
  // Names would crowd a glance this small; the full map shows them.
  if (!m.items) return m.markers.map((x) => ({ ...x, showLabel: false }));
  return m.items
    .filter((i) => i.kind !== "route")
    .map((i) => ({ key: i.key, lat: i.lat, lng: i.lng, label: "", title: i.title, kind: i.kind === "place" ? "place" : undefined, showLabel: false }));
});
const readMore = ref(false);

// The photos page: one large with previous and next, then every photo to pick from. -------------------------------

const photoIndex = ref(0);
const photo = computed(() => photos.value[Math.min(photoIndex.value, photos.value.length - 1)] ?? null);
const stepPhoto = (by: number) => {
  const n = photos.value.length;
  if (n) photoIndex.value = (photoIndex.value + by + n) % n;
};
/** From the region home: the photos page, at the photo tapped. */
function openPhotos(index = 0) {
  photoIndex.value = index;
  emit("navigate", "photos");
}
</script>

<template>
  <!-- The whole map, opened from the region's pages. -->
  <!-- The region home's search: its results in place of the home while something is typed (D-147). -->
  <RegionSearch
    v-if="(view ?? 'home') === 'home' && homeQuery?.trim()"
    :ctx="ctx"
    :place-id="placeId"
    :title="model.title?.text ?? ''"
    :query="homeQuery"
    @open="emit('open', $event)"
  />
  <RegionMap v-else-if="view === 'map'" :ctx="ctx" :place-id="placeId" :title="model.title?.text ?? ''" :query="mapQuery ?? ''" @open="emit('open', $event)" />

  <!-- The region's points of interest, by Category. -->
  <article v-else-if="view === 'pois'" class="px-[1em] pb-[1.2em] pt-[4.2em]">
    <p class="text-[0.66em] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">
      {{ model.title?.text ?? "" }} · {{ t.poisShort(pois.length) }}
    </p>
    <h1 class="mt-[0.2em] text-[2em] font-bold leading-[1.05] [font-family:var(--t-heading)] [text-wrap:balance]">{{ t.poisLong }}</h1>
    <p v-if="poiIntro" class="mt-[0.4em] text-[0.82em] text-[var(--t-muted)]">{{ poiIntro }}</p>
    <div v-if="poiCategories.length" class="region-rail mt-[1em] !snap-none" role="group" :aria-label="t.poisLong">
      <button type="button" class="region-chip" :aria-pressed="poiFilter === null" @click="poiFilter = null">
        {{ t.allCount(pois.length).replace(/[()]/g, "") }}
      </button>
      <button v-for="c in poiCategories" :key="c.id" type="button" class="region-chip" :aria-pressed="poiFilter === c.id" @click="poiFilter = c.id">
        {{ c.name }} {{ c.n }}
      </button>
    </div>
    <p class="mb-[0.7em] mt-[0.8em] text-[0.72em] text-[var(--t-muted)]">{{ t.shownOf(filteredPois.length, pois.length) }}</p>
    <div class="grid grid-cols-2 gap-[0.6em]">
      <button v-for="c in filteredPois" :key="c.target.id" type="button" class="region-card flex flex-col" @click="emit('open', c.target)">
        <span class="flex h-[6.4em] w-full flex-none items-center justify-center overflow-hidden bg-[var(--t-tint)]">
          <img v-if="c.image" :src="c.image" alt="" class="h-full w-full object-cover" />
          <MapPin v-else class="h-[1.3em] w-[1.3em] text-[var(--t-muted)]" aria-hidden="true" />
        </span>
        <span class="flex w-full flex-col px-[0.65em] pb-[0.65em] pt-[0.55em] text-start">
          <span class="line-clamp-2 text-[0.82em] font-bold leading-snug" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
          <span v-if="c.category" class="mt-[0.2em] line-clamp-2 text-[0.7em] text-[var(--t-muted)]">{{ c.category }}</span>
        </span>
      </button>
    </div>
  </article>

  <!-- The region's routes, by Category. -->
  <article v-else-if="view === 'routes'" class="px-[1em] pb-[1.2em] pt-[4.2em]">
    <p class="text-[0.66em] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">
      {{ model.title?.text ?? "" }} · {{ t.routesN(routes.length) }}
    </p>
    <h1 class="mt-[0.2em] text-[2em] font-bold leading-[1.05] [font-family:var(--t-heading)]">{{ t.routes }}</h1>
    <p class="mt-[0.4em] text-[0.82em] text-[var(--t-muted)]">{{ t.routesIntro }}</p>
    <div v-if="routeCategories.length" class="region-rail mt-[1em] !snap-none" role="group" :aria-label="t.routes">
      <button type="button" class="region-chip" :aria-pressed="routeFilter === null" @click="routeFilter = null">
        {{ t.allCount(routes.length).replace(/[()]/g, "") }}
      </button>
      <button v-for="c in routeCategories" :key="c.id" type="button" class="region-chip" :aria-pressed="routeFilter === c.id" @click="routeFilter = c.id">
        {{ c.name }} {{ c.n }}
      </button>
    </div>
    <div class="mt-[1em] flex flex-col gap-[0.8em]">
      <button v-for="r in filteredRoutes" :key="r.target.id" type="button" class="region-card flex flex-col" @click="emit('open', r.target)">
        <span class="relative flex h-[9.5em] w-full flex-none items-center justify-center overflow-hidden bg-[var(--t-tint)]">
          <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
          <RouteIcon v-else class="h-[1.5em] w-[1.5em] text-[var(--t-muted)]" aria-hidden="true" />
          <span v-if="r.km" class="absolute bottom-[0.6em] left-[0.6em] rounded-full bg-black/70 px-[0.6em] py-[0.2em] text-[0.68em] font-bold text-white">{{ r.km }}</span>
        </span>
        <span class="flex w-full flex-col px-[0.8em] pb-[0.8em] pt-[0.65em] text-start">
          <span class="line-clamp-2 text-[0.92em] font-bold leading-snug" :class="{ missing: r.titleMissing }">{{ r.title }}</span>
          <span v-if="r.stops || r.category" class="mt-[0.45em] flex flex-wrap gap-[0.3em]">
            <span v-if="r.stops" class="rounded-full bg-[var(--t-tint)] px-[0.6em] py-[0.15em] text-[0.66em] font-semibold">{{ r.stops }}</span>
            <span v-if="r.category" class="rounded-full bg-[var(--t-tint)] px-[0.6em] py-[0.15em] text-[0.66em] font-semibold">{{ r.category }}</span>
          </span>
        </span>
      </button>
    </div>
  </article>

  <!-- The region's guides, with what each brings together. -->
  <article v-else-if="view === 'guides'" class="px-[1em] pb-[1.2em] pt-[4.2em]">
    <p class="text-[0.66em] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">
      {{ model.title?.text ?? "" }} · {{ t.guidesN(guides.length) }}
    </p>
    <h1 class="mt-[0.2em] text-[2em] font-bold leading-[1.05] [font-family:var(--t-heading)]">{{ t.guides }}</h1>
    <p class="mt-[0.4em] text-[0.82em] text-[var(--t-muted)]">{{ t.guidesIntro }}</p>
    <div class="mt-[1em] flex flex-col gap-[0.8em]">
      <button v-for="c in guideCards" :key="c.target.id" type="button" class="region-card flex flex-col" @click="emit('open', c.target)">
        <span class="relative flex h-[9.5em] w-full flex-none items-center justify-center overflow-hidden bg-[var(--t-tint)]">
          <img v-if="c.image" :src="c.image" alt="" class="h-full w-full object-cover" />
          <BookOpen v-else class="h-[1.5em] w-[1.5em] text-[var(--t-muted)]" aria-hidden="true" />
          <span class="absolute left-[0.6em] top-[0.6em] rounded-full bg-[var(--t-primary)] px-[0.65em] py-[0.18em] text-[0.66em] font-bold text-[var(--t-on-primary)]">{{ t.guide }}</span>
        </span>
        <span class="flex w-full flex-col px-[0.8em] pb-[0.8em] pt-[0.65em] text-start">
          <span class="line-clamp-2 text-[0.92em] font-bold leading-snug" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
          <template v-if="c.includes.length">
            <span class="mt-[0.35em] text-[0.7em] font-semibold text-[var(--t-accent)]">{{ t.includes }}</span>
            <span class="mt-[0.35em] flex flex-wrap gap-[0.3em]">
              <span v-for="x in c.includes" :key="x" class="rounded-full bg-[var(--t-tint)] px-[0.6em] py-[0.15em] text-[0.66em] font-semibold">{{ x }}</span>
            </span>
          </template>
        </span>
      </button>
    </div>
  </article>

  <!-- The region's events, by month. -->
  <article v-else-if="view === 'events'" class="px-[1em] pb-[1.2em] pt-[4.2em]">
    <p class="text-[0.66em] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">
      {{ model.title?.text ?? "" }} · {{ t.eventsN(events.length) }}
    </p>
    <h1 class="mt-[0.2em] text-[2em] font-bold leading-[1.05] [font-family:var(--t-heading)]">{{ t.events }}</h1>
    <p class="mt-[0.4em] text-[0.82em] text-[var(--t-muted)]">{{ t.eventsIntro }}</p>
    <section v-for="m in eventMonths" :key="m.heading" class="mt-[1.1em]">
      <h2 class="mb-[0.5em] text-[0.7em] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">{{ m.heading }}</h2>
      <ul class="flex flex-col gap-[0.5em]">
        <li v-for="e in m.rows" :key="e.target.id">
          <button type="button" class="region-card region-row" @click="emit('open', e.target)">
            <span class="flex h-[3.3em] w-[3.1em] flex-none flex-col items-center justify-center rounded-[calc(var(--t-radius)*0.7)] bg-[var(--t-tint)] leading-none text-[var(--t-accent)]">
              <template v-if="e.when">
                <strong class="text-[1.15em] font-bold tabular-nums">{{ e.when.day.padStart(2, "0") }}</strong>
                <span class="mt-[0.25em] text-[0.58em] font-bold uppercase tracking-[0.05em]">{{ e.when.month }}</span>
              </template>
              <Clock v-else class="h-[1.2em] w-[1.2em]" aria-hidden="true" />
            </span>
            <span class="flex min-w-0 flex-1 flex-col text-start">
              <span class="line-clamp-2 text-[0.84em] font-bold leading-snug" :class="{ missing: e.titleMissing }">{{ e.title }}</span>
              <span v-if="e.when || e.where" class="mt-[0.2em] truncate text-[0.7em] text-[var(--t-muted)]">
                {{ [e.where, e.when?.time].filter(Boolean).join(" · ") }}
              </span>
            </span>
            <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </section>
  </article>

  <!-- The region's photos: one large, then all of them. -->
  <article v-else-if="view === 'photos'" class="pb-[1.2em] pt-[4.2em]">
    <div class="px-[1em]">
      <p class="text-[0.66em] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">
        {{ model.title?.text ?? "" }} · {{ t.photosN(photos.length) }}
      </p>
      <h1 class="mt-[0.2em] text-[2em] font-bold leading-[1.05] [font-family:var(--t-heading)]">{{ t.photos }}</h1>
    </div>
    <template v-if="photo">
      <figure class="mt-[0.9em]">
        <div class="relative h-[16em] bg-[var(--t-tint)]">
          <img :src="photo.url" :alt="photo.alt" class="h-full w-full object-cover" />
          <template v-if="photos.length > 1">
            <button type="button" class="photo-step left-[0.7em]" :aria-label="t.previous" @click="stepPhoto(-1)">
              <ChevronLeft class="h-[1.1em] w-[1.1em] rtl:-scale-x-100" aria-hidden="true" />
            </button>
            <button type="button" class="photo-step right-[0.7em]" :aria-label="t.next" @click="stepPhoto(1)">
              <ChevronRight class="h-[1.1em] w-[1.1em] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </template>
          <span class="absolute bottom-[0.7em] right-[0.7em] rounded-full bg-black/65 px-[0.6em] py-[0.15em] text-[0.68em] font-bold tabular-nums text-white" aria-live="polite">
            <span class="sr-only">{{ t.photoOf(photoIndex + 1, photos.length) }}</span>
            <span aria-hidden="true">{{ photoIndex + 1 }} / {{ photos.length }}</span>
          </span>
        </div>
        <figcaption v-if="photo.caption" class="px-[1em] pt-[0.6em] text-[0.8em] text-[var(--t-accent)]">{{ photo.caption }}</figcaption>
      </figure>
      <section v-if="photos.length > 1" class="mt-[1.3em] px-[1em]" aria-labelledby="region-all-photos">
        <h2 id="region-all-photos" class="region-heading mb-[0.6em]">{{ t.allPhotos }}</h2>
        <div class="grid grid-cols-2 gap-[0.5em]">
          <button
            v-for="(p, i) in photos"
            :key="p.url"
            type="button"
            class="aspect-[4/3] overflow-hidden rounded-[var(--t-radius)]"
            :class="i === photoIndex ? 'ring-[3px] ring-[var(--t-primary)] ring-offset-2 ring-offset-[var(--t-bg)]' : ''"
            :aria-pressed="i === photoIndex"
            :aria-label="p.alt || t.photoOf(i + 1, photos.length)"
            @click="photoIndex = i"
          >
            <img :src="p.url" alt="" class="h-full w-full object-cover" />
          </button>
        </div>
      </section>
    </template>
  </article>

  <article v-else class="pb-[1.2em]">
    <!-- Hero, edge to edge under the app's floating buttons, with the title over it. -->
    <header class="relative isolate flex min-h-[18.5em] flex-col justify-end overflow-hidden bg-[var(--t-primary)] px-[1.1em] pb-[1.2em] pt-[4.5em] text-white">
      <img v-if="hero && hero.type === 'hero'" :src="hero.image.url" :alt="hero.image.alt" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.6),rgba(0,0,0,0)_60%)]" aria-hidden="true"></div>
      <span class="mb-[0.55em] self-start rounded-full bg-black/45 px-[0.7em] py-[0.25em] text-[0.66em] font-semibold backdrop-blur-sm">
        {{ t.place }}<template v-if="parentTitle"> · {{ parentTitle }}</template>
      </span>
      <h1 class="text-[2.3em] font-bold leading-[1.05] [font-family:var(--t-heading)] [text-shadow:0_2px_10px_rgba(0,0,0,0.3)] [text-wrap:balance]" :class="{ missing: model.title?.missing }">
        {{ model.title?.text ?? "Untitled place" }}
      </h1>
    </header>

    <div class="flex flex-col gap-[calc(1.6em*var(--t-space))] px-[1em] pt-[1em]">
      <!-- What the region holds. -->
      <ul v-if="counts.length" class="grid grid-cols-2 gap-[0.5em]">
        <li v-for="c in counts" :key="c.label" class="region-card flex items-baseline gap-[0.5em] px-[0.8em] py-[0.65em]">
          <strong class="text-[1.2em] font-bold tabular-nums" :style="{ color: c.tone }">{{ c.n }}</strong>
          <span class="min-w-0 truncate text-[0.74em] text-[var(--t-muted)]">{{ c.label }}</span>
        </li>
      </ul>

      <!-- Summary in the heading face, then the description, opened on demand. -->
      <section v-if="summary || description" class="flex flex-col gap-[0.55em]">
        <p v-if="summary" class="text-[1.2em] font-normal leading-snug [font-family:var(--t-heading)]" :class="{ missing: summary.missing }">
          {{ summary.text }}
        </p>
        <template v-if="description">
          <p class="whitespace-pre-line text-[0.86em] leading-relaxed text-[var(--t-muted)]" :class="[{ missing: description.missing }, readMore ? '' : 'line-clamp-3']">{{ description.text }}</p>
          <button type="button" class="self-start text-[0.8em] font-bold text-[var(--t-accent)]" :aria-expanded="readMore" @click="readMore = !readMore">
            {{ readMore ? t.readLess : t.readMoreLong }}
          </button>
        </template>
      </section>

      <!-- Photos, side by side. -->
      <section v-if="photos.length" aria-labelledby="region-photos">
        <div class="region-head">
          <h2 id="region-photos" class="region-heading">{{ t.photos }}</h2>
          <button type="button" class="region-all" @click="openPhotos()">{{ t.allCount(photos.length, "f") }}</button>
        </div>
        <div class="region-rail">
          <button
            v-for="(p, i) in photos"
            :key="p.url"
            type="button"
            class="h-[10em] flex-none snap-start overflow-hidden rounded-[var(--t-radius)]"
            :class="photos.length > 1 ? 'w-[80%]' : 'w-full'"
            @click="openPhotos(i)"
          >
            <img :src="p.url" :alt="p.alt" class="h-full w-full object-cover" />
          </button>
        </div>
      </section>

      <!-- Points of interest, side by side. -->
      <section v-if="pois.length" aria-labelledby="region-pois">
        <div class="region-head">
          <h2 id="region-pois" class="region-heading">{{ t.poisLong }}</h2>
          <button type="button" class="region-all" @click="emit('navigate', 'pois')">{{ t.allCount(pois.length, "n") }}</button>
        </div>
        <div class="region-rail">
          <button v-for="c in poiCards" :key="c.target.id" type="button" class="region-card flex w-[9.6em] flex-none snap-start flex-col" @click="emit('open', c.target)">
            <span class="flex h-[6.6em] w-full flex-none items-center justify-center overflow-hidden bg-[var(--t-tint)]">
              <img v-if="c.image" :src="c.image" alt="" class="h-full w-full object-cover" />
              <MapPin v-else class="h-[1.3em] w-[1.3em] text-[var(--t-muted)]" aria-hidden="true" />
            </span>
            <span class="flex w-full flex-col px-[0.65em] pb-[0.65em] pt-[0.55em] text-start">
              <span class="line-clamp-2 text-[0.82em] font-bold leading-snug" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
              <span v-if="c.category" class="mt-[0.2em] truncate text-[0.7em] text-[var(--t-muted)]">{{ c.category }}</span>
            </span>
          </button>
        </div>
      </section>

      <!-- Routes through the region. -->
      <section v-if="routes.length" aria-labelledby="region-routes">
        <div class="region-head">
          <h2 id="region-routes" class="region-heading">{{ t.routes }}</h2>
          <button type="button" class="region-all" @click="emit('navigate', 'routes')">{{ t.allCount(routes.length, "f") }}</button>
        </div>
        <ul class="flex flex-col gap-[0.5em]">
          <li v-for="r in routeRows" :key="r.target.id">
            <button type="button" class="region-card region-row" @click="emit('open', r.target)">
              <span class="flex h-[3.3em] w-[3.3em] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.7)] bg-[var(--t-tint)]">
                <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
                <RouteIcon v-else class="h-[1.2em] w-[1.2em] text-[var(--t-muted)]" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col text-start">
                <span class="line-clamp-2 text-[0.84em] font-bold leading-snug" :class="{ missing: r.titleMissing }">{{ r.title }}</span>
                <span class="mt-[0.2em] truncate text-[0.7em] text-[var(--t-muted)]">{{ r.facts }}</span>
              </span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <!-- Guides, side by side, with what each includes. -->
      <section v-if="guides.length" aria-labelledby="region-guides">
        <div class="region-head">
          <h2 id="region-guides" class="region-heading">{{ t.guides }}</h2>
          <button type="button" class="region-all" @click="emit('navigate', 'guides')">{{ t.allCount(guides.length, "m") }}</button>
        </div>
        <div class="region-rail">
          <button v-for="c in guideCards" :key="c.target.id" type="button" class="region-card flex w-[13em] flex-none snap-start flex-col" @click="emit('open', c.target)">
            <span class="relative flex h-[7em] w-full flex-none items-center justify-center overflow-hidden bg-[var(--t-tint)]">
              <img v-if="c.image" :src="c.image" alt="" class="h-full w-full object-cover" />
              <BookOpen v-else class="h-[1.3em] w-[1.3em] text-[var(--t-muted)]" aria-hidden="true" />
              <span class="absolute left-[0.55em] top-[0.55em] rounded-full bg-[var(--t-primary)] px-[0.6em] py-[0.15em] text-[0.64em] font-bold text-[var(--t-on-primary)]">{{ t.guide }}</span>
            </span>
            <span class="flex w-full flex-col px-[0.7em] pb-[0.7em] pt-[0.55em] text-start">
              <span class="line-clamp-2 text-[0.84em] font-bold leading-snug" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
              <template v-if="c.includes.length">
                <span class="mt-[0.35em] text-[0.68em] text-[var(--t-muted)]">{{ t.includes }}</span>
                <span class="mt-[0.3em] flex flex-wrap gap-[0.3em]">
                  <span v-for="x in c.includes" :key="x" class="rounded-full bg-[var(--t-tint)] px-[0.55em] py-[0.12em] text-[0.64em] font-semibold">{{ x }}</span>
                </span>
              </template>
            </span>
          </button>
        </div>
      </section>

      <!-- Events, soonest first, with their date. -->
      <section v-if="events.length" aria-labelledby="region-events">
        <div class="region-head">
          <h2 id="region-events" class="region-heading">{{ t.events }}</h2>
          <button type="button" class="region-all" @click="emit('navigate', 'events')">{{ t.allCount(events.length, "f") }}</button>
        </div>
        <ul class="flex flex-col gap-[0.5em]">
          <li v-for="e in eventRows" :key="e.target.id">
            <button type="button" class="region-card region-row" @click="emit('open', e.target)">
              <span class="flex h-[3.3em] w-[3.1em] flex-none flex-col items-center justify-center rounded-[calc(var(--t-radius)*0.7)] bg-[var(--t-tint)] leading-none text-[var(--t-accent)]">
                <template v-if="e.when">
                  <strong class="text-[1.15em] font-bold tabular-nums">{{ e.when.day.padStart(2, "0") }}</strong>
                  <span class="mt-[0.25em] text-[0.58em] font-bold uppercase tracking-[0.05em]">{{ e.when.month }}</span>
                </template>
                <Clock v-else class="h-[1.2em] w-[1.2em]" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col text-start">
                <span class="line-clamp-2 text-[0.84em] font-bold leading-snug" :class="{ missing: e.titleMissing }">{{ e.title }}</span>
                <span v-if="e.when || e.where" class="mt-[0.2em] truncate text-[0.7em] text-[var(--t-muted)]">
                  {{ [e.where, e.when?.time].filter(Boolean).join(" · ") }}
                </span>
              </span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <!-- Visit and accessibility notes, when written. -->
      <template v-for="b in moreTexts" :key="b.type === 'text' ? b.label : ''">
        <section v-if="b.type === 'text' && b.value">
          <h2 class="region-heading mb-[0.4em]">{{ textHeading(b.label, t) }}</h2>
          <p class="whitespace-pre-line text-[0.86em] leading-relaxed" :class="{ missing: b.value.missing }">{{ b.value.text }}</p>
        </section>
      </template>

      <!-- The map at a glance, then the way into the whole map. -->
      <section v-if="mapBlock" aria-labelledby="region-map" class="flex flex-col gap-[0.9em]">
        <div>
          <div class="region-head">
            <h2 id="region-map" class="region-heading">{{ t.map }}</h2>
            <span class="text-[0.72em] font-semibold text-[var(--t-secondary)]">{{ t.placesCount(markers.length) }}</span>
          </div>
          <div class="region-map pointer-events-none h-[13em] overflow-hidden rounded-[var(--t-radius)]">
            <GeoMapCanvas
              app
              :view="mapBlock.view"
              :bounds="mapBlock.bounds"
              :markers="markers"
              fit-to-bounds
              :limit-to-bounds="false"
              :colour="POI_COLOUR"
              height="100%"
              :label="`${t.map}: ${model.title?.text ?? ''}`"
            />
          </div>
        </div>
        <button
          type="button"
          class="flex w-full items-center justify-center gap-[0.5em] rounded-[var(--t-radius)] bg-[var(--t-primary)] px-[1em] py-[0.85em] text-[0.92em] font-bold text-[var(--t-on-primary)]"
          @click="emit('navigate', 'map')"
        >
          <MapIcon class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.openMap }}
        </button>
      </section>
    </div>
  </article>
</template>

<style scoped>
.region-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.6em;
  margin-bottom: 0.6em;
}
.region-heading {
  font-family: var(--t-heading);
  font-size: 1.05em;
  font-weight: 700;
}
.region-all {
  flex: none;
  font-size: 0.76em;
  font-weight: 700;
  color: var(--t-accent);
}
/* A row that scrolls sideways, running to the screen's edges. */
.region-rail {
  display: flex;
  align-items: stretch;
  gap: 0.6em;
  margin-inline: -1em;
  padding: 0 1em 0.3em;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.photo-step {
  position: absolute;
  top: 50%;
  display: flex;
  height: 2.2em;
  width: 2.2em;
  translate: 0 -50%;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: #fff;
  color: #1a1a1a;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}
.region-chip {
  flex: none;
  border-radius: 999px;
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 0 0 1px var(--t-border);
  padding: 0.4em 0.9em;
  font-size: 0.74em;
  font-weight: 600;
  white-space: nowrap;
}
.region-chip[aria-pressed="true"] {
  background: var(--t-primary);
  color: var(--t-on-primary);
  box-shadow: none;
}
.region-card {
  overflow: hidden;
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.07);
}
.region-card:hover {
  box-shadow: 0 0 0 1px var(--t-primary);
}
.region-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75em;
  padding: 0.55em 0.7em 0.55em 0.55em;
}
/* A glance at the map: no zoom, locate or fullscreen buttons; the credits stay. */
.region-map :deep(.leaflet-control:not(.leaflet-control-attribution)) {
  display: none;
}
/* The credits on one line, small, as in the design. */
.region-map :deep(.leaflet-control-attribution) {
  font-size: 8px;
  white-space: nowrap;
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
