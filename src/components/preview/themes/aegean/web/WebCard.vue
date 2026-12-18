<script setup lang="ts">
/*
 * One card of the Aegean web pages (owner design "Κέρκυρα — web", D-148): a guide (image on the left with "Guide",
 * then the title and what it includes), a route (image with its length, then the title, stops and Category), a point
 * of interest (image, title, Category) or an event (date tile, title, venue and time).
 */
import { computed } from "vue";
import { BookOpen, MapPin, Route as RouteIcon } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { EventCard, GuideCard, PoiCard, RouteCard } from "../cards";
import "./web.css";

const props = defineProps<
  | { kind: "poi"; card: PoiCard; language: string | null }
  | { kind: "route"; card: RouteCard; language: string | null }
  | { kind: "guide"; card: GuideCard; language: string | null }
  | { kind: "event"; card: EventCard; language: string | null }
>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();
const t = computed(() => previewStrings(props.language));
</script>

<template>
  <!-- A guide: side by side. -->
  <button v-if="kind === 'guide'" type="button" class="aw-card flex min-h-[11em]" @click="emit('open', card.target)">
    <span class="relative w-[42%] flex-none bg-[var(--t-tint)]">
      <img v-if="card.image" :src="card.image" alt="" class="absolute inset-0 h-full w-full object-cover" />
      <BookOpen v-else class="absolute left-1/2 top-1/2 h-[1.6em] w-[1.6em] -translate-x-1/2 -translate-y-1/2 text-[var(--t-muted)]" aria-hidden="true" />
      <span class="aw-dark-chip absolute left-[0.7em] top-[0.7em]">{{ t.guide }}</span>
    </span>
    <span class="flex min-w-0 flex-1 flex-col justify-center gap-[0.45em] p-[1.2em]">
      <span class="text-[1.08em] font-bold leading-snug">{{ card.title }}</span>
      <template v-if="card.includes.length">
        <span class="text-[0.72em] font-bold text-[var(--t-muted)]">{{ t.includes }}</span>
        <span class="flex flex-wrap gap-[0.35em]">
          <span v-for="x in card.includes" :key="x" class="aw-chip">{{ x }}</span>
        </span>
      </template>
    </span>
  </button>

  <!-- A route: image above, its length on it. -->
  <button v-else-if="kind === 'route'" type="button" class="aw-card flex flex-col" @click="emit('open', card.target)">
    <span class="relative h-[12em] w-full flex-none bg-[var(--t-tint)]">
      <img v-if="card.image" :src="card.image" alt="" class="h-full w-full object-cover" />
      <RouteIcon v-else class="absolute left-1/2 top-1/2 h-[1.6em] w-[1.6em] -translate-x-1/2 -translate-y-1/2 text-[var(--t-muted)]" aria-hidden="true" />
      <span v-if="card.km" class="aw-dark-chip absolute bottom-[0.7em] left-[0.7em]">{{ card.km }}</span>
    </span>
    <span class="flex flex-col gap-[0.3em] p-[1em]">
      <span class="text-[1em] font-bold leading-snug">{{ card.title }}</span>
      <span class="text-[0.76em] text-[var(--t-muted)]">{{ [card.stops, card.category].filter(Boolean).join(" · ") }}</span>
    </span>
  </button>

  <!-- A point of interest. -->
  <button v-else-if="kind === 'poi'" type="button" class="aw-card flex flex-col" @click="emit('open', card.target)">
    <span class="relative h-[9.5em] w-full flex-none bg-[var(--t-tint)]">
      <img v-if="card.image" :src="card.image" alt="" class="h-full w-full object-cover" />
      <MapPin v-else class="absolute left-1/2 top-1/2 h-[1.5em] w-[1.5em] -translate-x-1/2 -translate-y-1/2 text-[var(--t-muted)]" aria-hidden="true" />
    </span>
    <span class="flex flex-col gap-[0.25em] p-[0.95em]">
      <span class="text-[0.95em] font-bold leading-snug">{{ card.title }}</span>
      <span v-if="card.category" class="text-[0.76em] text-[var(--t-muted)]">{{ card.category }}</span>
    </span>
  </button>

  <!-- An event: its date tile. -->
  <button v-else type="button" class="aw-card flex items-center gap-[0.9em] p-[0.9em]" @click="emit('open', card.target)">
    <span class="flex h-[3.6em] w-[3.6em] flex-none flex-col items-center justify-center rounded-[0.6em] bg-[#ede7fa] text-[#4a1fa8]">
      <strong class="text-[1.15em] leading-none">{{ card.day ?? "—" }}</strong>
      <span class="mt-[0.2em] text-[0.62em] font-bold">{{ card.month }}</span>
    </span>
    <span class="flex min-w-0 flex-col gap-[0.2em]">
      <span class="text-[0.95em] font-bold leading-snug">{{ card.title }}</span>
      <span class="truncate text-[0.76em] text-[var(--t-muted)]">{{ [card.where, card.time].filter(Boolean).join(" · ") }}</span>
    </span>
  </button>
</template>
