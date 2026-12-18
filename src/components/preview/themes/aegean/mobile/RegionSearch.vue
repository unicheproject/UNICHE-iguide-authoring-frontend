<script setup lang="ts">
/*
 * The search of a region's home on a phone with the Aegean theme (owner, D-147): what is typed in the header's
 * search bar finds the region's points of interest, routes, guides and events by title, accents and case ignored,
 * and nothing outside the region. Each result opens its page.
 */
import { computed } from "vue";
import { BookOpen, CalendarDays, ChevronRight, MapPin, Route as RouteIcon } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { kioskItems, type KioskItem, type KioskKind } from "../items";

const props = defineProps<{ ctx: PreviewContext; placeId: string; title: string; query: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const t = computed(() => previewStrings(props.ctx.language));
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(props.ctx.language ?? undefined);
const found = computed(() => {
  const q = fold(props.query.trim());
  return q ? kioskItems(props.ctx, props.placeId).filter((i) => fold(i.title).includes(q)) : [];
});
const ICONS = { poi: MapPin, route: RouteIcon, guide: BookOpen, event: CalendarDays };
const kindName = (k: KioskKind) => ({ poi: t.value.poi, route: t.value.route, guide: t.value.guide, event: t.value.event })[k];
/** "Point of interest · Beaches"; a route's and a guide's line already start with their kind. */
const metaOf = (i: KioskItem) => (i.kind === "route" || i.kind === "guide" ? i.subtitle : [kindName(i.kind), i.subtitle].filter(Boolean).join(" · "));
</script>

<template>
  <section class="px-[1em] pb-[1.4em] pt-[4.6em]" :aria-label="t.results">
    <div class="mb-[0.8em] flex items-baseline justify-between gap-[0.75em]">
      <h1 class="truncate text-[1.5em] font-bold [font-family:var(--t-heading)]">{{ title }}</h1>
      <span class="flex-none text-[0.78em] text-[var(--t-muted)]" aria-live="polite">{{ t.resultsN(found.length) }}</span>
    </div>
    <ul v-if="found.length" class="flex flex-col gap-[0.5em]">
      <li v-for="i in found" :key="i.key">
        <button
          type="button"
          class="flex w-full items-center gap-[0.75em] rounded-[var(--t-radius)] bg-[var(--t-surface,#fff)] p-[0.55em] pe-[0.7em] text-start shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
          @click="emit('open', i.target)"
        >
          <span class="flex h-[3em] w-[3.4em] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--t-radius)*0.6)] bg-[var(--t-tint)]">
            <img v-if="i.image" :src="i.image" alt="" class="h-full w-full object-cover" />
            <component :is="ICONS[i.kind]" v-else class="h-[1.1em] w-[1.1em] text-[var(--t-muted)]" aria-hidden="true" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
            <span class="line-clamp-2 text-[0.86em] font-bold leading-snug">{{ i.title }}</span>
            <span class="truncate text-[0.7em] text-[var(--t-muted)]">{{ metaOf(i) }}</span>
          </span>
          <ChevronRight class="h-[1em] w-[1em] flex-none text-[var(--t-muted)] rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p v-else class="text-[0.82em] text-[var(--t-muted)]">{{ t.noResults }}</p>
  </section>
</template>
