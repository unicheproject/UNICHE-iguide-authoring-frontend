<script setup lang="ts">
/*
 * The Gallery House web header (D-155): the wordmark; the design's links (Home, Collection, Routes, Visit: the floor
 * plan), the current one purple and underlined; the Project's languages, the current one black.
 */
import { computed } from "vue";
import { previewStrings } from "@/components/preview/strings";
import type { ProjectLanguage } from "@/platform/languages";

export type GalleryWebTab = "home" | "collection" | "routes" | "visit";

const props = defineProps<{ brand: string; logo: string | null; current: GalleryWebTab | null; languages: ProjectLanguage[]; language: string | null }>();
const emit = defineEmits<{ go: [tab: GalleryWebTab]; language: [code: string] }>();
const t = computed(() => previewStrings(props.language));
const links = computed<{ key: GalleryWebTab; label: string }[]>(() => [
  { key: "home", label: t.value.home },
  { key: "collection", label: t.value.collection },
  { key: "routes", label: t.value.routes },
  { key: "visit", label: t.value.visit },
]);
</script>

<template>
  <header class="flex min-h-[4.4em] flex-none items-center gap-[2em] border-b border-[#ECE8F2] bg-white px-[max(2em,calc((100%-76em)/2))] text-[#030712]">
    <button type="button" class="flex min-w-0 flex-none items-center gap-[0.5em]" @click="emit('go', 'home')">
      <img v-if="logo" :src="logo" alt="" class="h-[1.6em] w-auto object-contain" />
      <span class="truncate text-[1.45em] font-semibold [font-family:var(--t-heading)]">{{ brand }}</span>
    </button>
    <nav class="flex min-w-0 flex-1 flex-wrap items-center gap-x-[1.8em] gap-y-[0.2em] text-[0.95em]">
      <button
        v-for="l in links"
        :key="l.key"
        type="button"
        class="border-b-2 py-[0.15em]"
        :class="current === l.key ? 'border-[#4C1D8B] font-semibold text-[#4C1D8B]' : 'border-transparent text-[#3A3450] hover:text-[#4C1D8B]'"
        :aria-current="current === l.key ? 'page' : undefined"
        @click="emit('go', l.key)"
      >
        {{ l.label }}
      </button>
    </nav>
    <div v-if="languages.length" class="flex flex-none items-center gap-[0.3em]" role="group" :aria-label="t.language">
      <button
        v-for="l in languages"
        :key="l.languageCode"
        type="button"
        class="h-[2.2em] min-w-[2.6em] rounded-full px-[0.8em] text-[0.78em] font-bold uppercase"
        :class="l.languageCode === language ? 'bg-[#030712] text-white' : 'text-[#030712]'"
        :aria-pressed="l.languageCode === language"
        :lang="l.languageCode"
        :title="l.displayName"
        @click="emit('language', l.languageCode)"
      >
        {{ l.languageCode }}
      </button>
    </div>
  </header>
</template>
