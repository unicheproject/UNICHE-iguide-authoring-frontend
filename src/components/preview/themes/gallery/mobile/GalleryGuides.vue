<script setup lang="ts">
/*
 * The museum's guides on a phone with the Gallery House theme (owner design "Gallery House — οδηγοί (κινητό)",
 * D-151): back and the language; the museum and how many guides, "Guides" and what a guide is; then a card per
 * guide with its image, its time, title, summary and what it includes. The design's audience has no field (G-046).
 */
import { computed } from "vue";
import { ArrowLeft, BookOpen } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { museumContent } from "../content";

const props = defineProps<{ ctx: PreviewContext; museumId: string; brand: string; language: string | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; back: [] }>();

const t = computed(() => previewStrings(props.ctx.language));
const guides = computed(() => museumContent(props.ctx, props.museumId).guides);
</script>

<template>
  <div class="gg min-h-full pb-[2em]">
    <div class="flex items-center gap-[0.6em] px-[1em] pt-[0.9em]">
      <button type="button" class="flex h-[2.75em] w-[2.75em] flex-none items-center justify-center rounded-full border border-[#E7E2EF] bg-white" :aria-label="t.back" @click="emit('back')">
        <ArrowLeft class="h-[1.15em] w-[1.15em] rtl:-scale-x-100" aria-hidden="true" />
      </button>
      <span class="flex-1"></span>
      <span class="flex h-[2.75em] min-w-[2.75em] flex-none items-center justify-center rounded-full bg-[#030712] px-[0.85em] text-[0.82em] font-bold uppercase text-white">{{ language ?? "—" }}</span>
    </div>

    <div class="flex flex-col gap-[0.5em] px-[1.25em] pt-[1.1em]">
      <span class="text-[0.75em] font-bold uppercase tracking-[0.1em] text-[#5B5470]">{{ brand }} · {{ t.guidesN(guides.length) }}</span>
      <h1 class="text-[2.25em] font-semibold leading-tight [font-family:var(--t-heading)]">{{ t.guides }}</h1>
      <p class="text-[0.94em] leading-[1.55] text-[#3A3450]">{{ t.museumGuidesIntro }}</p>
    </div>

    <div class="flex flex-col gap-[0.9em] px-[1em] pt-[1.25em]">
      <p v-if="!guides.length" class="py-[2em] text-center text-[0.88em] text-[#5B5470]">{{ t.nothingHere }}</p>
      <button
        v-for="g in guides"
        :key="g.target.id"
        type="button"
        class="flex flex-col overflow-hidden rounded-[1.25em] border border-[#E7E2EF] bg-white text-start"
        @click="emit('open', g.target)"
      >
        <span class="relative block h-[10.6em] w-full">
          <img v-if="g.image" :src="g.image" alt="" class="h-full w-full object-cover" />
          <span v-else class="flex h-full w-full items-center justify-center bg-[#E4DDEF]">
            <BookOpen class="h-[3em] w-[3em] text-[#6B5A8E]" :stroke-width="1.25" aria-hidden="true" />
          </span>
          <span class="absolute left-[0.75em] top-[0.75em] rounded-full bg-[#030712] px-[0.9em] py-[0.35em] text-[0.7em] font-bold text-white">{{ t.guide }}</span>
        </span>
        <span class="flex min-w-0 flex-col gap-[0.6em] p-[1.1em]">
          <span v-if="g.minutes" class="text-[0.75em] font-semibold text-[#5B5470]">≈ {{ g.minutes }}′</span>
          <strong class="text-[1.5em] font-semibold leading-[1.15] [font-family:var(--t-heading)]">{{ g.title }}</strong>
          <span v-if="g.summary" class="text-[0.88em] leading-[1.55] text-[#3A3450]">{{ g.summary }}</span>
          <template v-if="g.includes.length">
            <span class="text-[0.75em] font-semibold text-[#5B5470]">{{ t.includes }}</span>
            <span class="flex flex-wrap gap-[0.4em]">
              <span v-for="i in g.includes" :key="i" class="flex h-[2.3em] items-center rounded-full bg-[#EDE7F7] px-[0.85em] text-[0.75em] font-semibold text-[#3A2A5C]">{{ i }}</span>
            </span>
          </template>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.gg {
  background: #f7f4fb;
  color: #030712;
}
</style>
