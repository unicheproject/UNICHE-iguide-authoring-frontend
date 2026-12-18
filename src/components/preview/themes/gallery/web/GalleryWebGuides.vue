<script setup lang="ts">
/*
 * The museum's guides on the web with the Gallery House theme (owner design "Gallery House — οδηγοί web", D-155):
 * the crumbs, "Guides" and what a guide is, then a wide card per guide, its image on one side and its time, title,
 * summary and what it includes on the other. The design's audience has no field (G-046).
 */
import { computed } from "vue";
import { BookOpen } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { museumContent } from "../content";
import "./web.css";

const props = defineProps<{ ctx: PreviewContext; museumId: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: [] }>();
const t = computed(() => previewStrings(props.ctx.language));
const guides = computed(() => museumContent(props.ctx, props.museumId).guides);
</script>

<template>
  <article class="gw pb-[3em] pt-[1.8em]">
    <div class="gw-page flex flex-col gap-[1.4em]">
      <nav class="gw-crumbs" :aria-label="t.home"><button type="button" @click="emit('home')">{{ t.home }}</button><span aria-hidden="true">›</span><span>{{ t.guides }}</span></nav>
      <div class="flex flex-col gap-[0.6em]">
        <h1 class="gw-h1">{{ t.guides }}</h1>
        <p class="max-w-[42em] text-[1.05em] leading-[1.6] text-[#3A3450]">{{ t.museumGuidesIntro }}</p>
      </div>
      <p v-if="!guides.length" class="gw-muted py-[2em] text-center">{{ t.nothingHere }}</p>
      <button v-for="g in guides" :key="g.target.id" type="button" class="gw-card grid min-h-[17em] grid-cols-[5fr_7fr] overflow-hidden text-start" @click="emit('open', g.target)">
        <span class="relative block bg-[#E4DDEF]">
          <img v-if="g.image" :src="g.image" alt="" class="absolute inset-0 h-full w-full object-cover" />
          <BookOpen v-else class="absolute left-1/2 top-1/2 h-[4.5em] w-[4.5em] -translate-x-1/2 -translate-y-1/2 text-[#6B5A8E]" :stroke-width="1" aria-hidden="true" />
          <span class="absolute left-[0.8em] top-[0.8em] rounded-full bg-[#030712] px-[0.85em] py-[0.3em] text-[0.72em] font-bold text-white">{{ t.guide }}</span>
        </span>
        <span class="flex flex-col gap-[0.65em] p-[1.4em]">
          <span v-if="g.minutes" class="gw-muted text-[0.78em] font-semibold">≈ {{ g.minutes }}′</span>
          <strong class="text-[1.9em] font-semibold leading-[1.1] [font-family:var(--t-heading)]">{{ g.title }}</strong>
          <span v-if="g.summary" class="text-[0.92em] leading-[1.6] text-[#3A3450]">{{ g.summary }}</span>
          <template v-if="g.includes.length">
            <span class="gw-muted text-[0.78em] font-semibold">{{ t.includes }}</span>
            <span class="flex flex-wrap gap-[0.35em]"><span v-for="i in g.includes" :key="i" class="gw-chip">{{ i }}</span></span>
          </template>
        </span>
      </button>
    </div>
  </article>
</template>
