<script setup lang="ts">
/**
 * "Your content" (`12` §3 Dashboard, D-070, D-094): one tile per content kind with its icon, its count (active plus
 * draft), and a link to its list. Kinds with content come first; an empty kind is a grey "Not started" tile that
 * leads to its list with "Add the first one".
 */
import { computed, type Component } from "vue";
import { RouterLink } from "vue-router";
import { BookOpen, CalendarDays, Image, LayoutPanelLeft, Map, MapPin, Route, Star, Tag } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/platform/api";
import type { ContentCount } from "@/platform/overview";
import { sectionLocation } from "@/workspace/sections";

const props = defineProps<{
  projectId: string;
  counts: ContentCount[] | null;
  countsError: ApiError | null;
}>();
const emit = defineEmits<{ retry: [] }>();

const ICONS: Record<string, Component> = {
  places: MapPin,
  pois: Star,
  routes: Route,
  guides: BookOpen,
  events: CalendarDays,
  categories: Tag,
  assets: Image,
  maps: Map,
  "floor-plans": LayoutPanelLeft,
};

const ORDER = ["places", "pois", "maps", "categories", "assets", "routes", "guides", "events", "floor-plans"];

// Maps and floor plans are part of their Spatial Area (D-113), so they have no tile of their own.
const tiles = computed(() =>
  (props.counts ?? [])
    .filter((c) => c.kind.path !== "maps" && c.kind.path !== "floor-plans")
    .map((c) => ({ ...c, total: c.active + c.draft, icon: ICONS[c.kind.path] ?? Tag }))
    .sort((a, b) => Number(b.total > 0) - Number(a.total > 0) || ORDER.indexOf(a.kind.path) - ORDER.indexOf(b.kind.path)),
);
const total = computed(() => tiles.value.reduce((n, c) => n + c.total, 0));
</script>

<template>
  <section class="rounded-xl border bg-card px-5 py-4" aria-labelledby="content-heading">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h2 id="content-heading" class="text-base font-bold">Your content</h2>
      <p v-if="counts" class="text-xs text-muted-foreground">
        {{ total }} {{ total === 1 ? "item" : "items" }}, active and draft
      </p>
    </div>

    <div v-if="countsError" class="mt-3 text-sm text-gray-700">
      <p>The content could not be counted. {{ countsError.platformUnavailable ? "The UNICHE platform is not reachable." : countsError.message }}</p>
      <p v-if="countsError.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ countsError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="emit('retry')">Try again</Button>
    </div>
    <ul v-else-if="!counts" class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2" aria-busy="true" aria-label="Counting content">
      <li v-for="n in 9" :key="n" class="h-[6.25rem] animate-pulse rounded-xl bg-muted" />
    </ul>
    <ul v-else class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
      <li v-for="tile in tiles" :key="tile.kind.path">
        <RouterLink
          :to="sectionLocation(projectId, tile.kind.section)"
          class="group flex h-full flex-col rounded-xl border p-3 no-underline transition-colors"
          :class="tile.total ? 'bg-card text-foreground hover:border-primary/40 hover:bg-primary/[0.03]' : 'bg-muted/60 text-foreground hover:bg-muted'"
          :aria-label="tile.total ? `${tile.total} ${tile.kind.label}, view all` : `${tile.kind.label}, not started, add the first one`"
        >
          <span
            class="flex h-7 w-7 items-center justify-center rounded-md"
            :class="tile.total ? 'bg-secondary text-primary' : 'border bg-card text-muted-foreground'"
            aria-hidden="true"
          >
            <component :is="tile.icon" class="h-4 w-4" />
          </span>
          <template v-if="tile.total">
            <span class="mt-2.5 text-2xl font-extrabold tabular-nums leading-none">{{ tile.total }}</span>
            <span class="mt-1.5 text-xs font-semibold leading-tight">{{ tile.kind.label }}</span>
            <span class="mt-0.5 text-2xs text-gray-700 group-hover:text-primary">View all</span>
          </template>
          <template v-else>
            <span class="mt-2.5 text-2xs text-muted-foreground">Not started</span>
            <span class="mt-0.5 text-xs font-semibold leading-tight">{{ tile.kind.label }}</span>
            <span class="mt-1.5 text-2xs font-semibold text-primary group-hover:opacity-75">+ Add the first one</span>
          </template>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
