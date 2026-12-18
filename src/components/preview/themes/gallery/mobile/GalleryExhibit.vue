<script setup lang="ts">
/*
 * One exhibit on a phone with the Gallery House theme (owner design "Gallery House — έκθεμα (κινητό)", D-154): a tall
 * image with "Scanned · code" when it came from the code sheet; its title and room; its narration as a player; its
 * texts; the next stop on a route; its details; where it is on the floor's plan; the other exhibits in its room. The
 * design's period and material have no fields (G-047).
 */
import { computed } from "vue";
import { ArrowLeft, Check, ChevronRight, LayoutGrid } from "lucide-vue-next";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { usePoiPage } from "../../aegean/usePoiPage";
import { exhibitContent } from "../content";
import NarrationPlayer from "../NarrationPlayer.vue";

const props = defineProps<{
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
  museumId: string;
  scanned: boolean;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; back: []; plan: [floorId: string] }>();

const { t, ctx, poiId, hero, summary, description, moreTexts, media } = usePoiPage(props);
const x = computed(() => (poiId.value ? exhibitContent(ctx.value, props.museumId, poiId.value) : null));
const code = computed(() => x.value?.row?.code ?? null);
const title = computed(() => props.model.title?.text ?? x.value?.row?.title ?? "");

// The narration. -----------------------------------------------------------------------------------------------------
const narration = computed(() => {
  const b = media.value.find((x) => x.type === "audio");
  return b && b.type === "audio" ? { url: b.url } : null;
});
</script>

<template>
  <article v-if="x" class="gx min-h-full pb-[2em]">
    <!-- Hero -->
    <div class="relative flex h-[26.25em] items-center justify-center overflow-hidden bg-[#E9E4DA]">
      <img v-if="hero" :src="hero.url" :alt="hero.alt ?? ''" class="absolute inset-0 h-full w-full object-cover" />
      <LayoutGrid v-else class="h-[5em] w-[5em] text-[#7A6E5E]" :stroke-width="1" aria-hidden="true" />
      <div class="absolute inset-x-[1em] top-[0.9em] flex items-center gap-[0.5em]">
        <button type="button" class="flex h-[2.75em] w-[2.75em] items-center justify-center rounded-full bg-white" :aria-label="t.back" @click="emit('back')">
          <ArrowLeft class="h-[1.15em] w-[1.15em] rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <span class="flex-1"></span>
        <span class="flex h-[2.75em] min-w-[2.75em] items-center justify-center rounded-full bg-[#030712] px-[0.85em] text-[0.82em] font-bold uppercase text-white">{{ language ?? "—" }}</span>
      </div>
      <span v-if="scanned" class="absolute bottom-[1em] left-[1em] flex h-[2.65em] items-center gap-[0.4em] rounded-full bg-[#1F6B45] px-[1em] text-[0.75em] font-bold text-white">
        <Check class="h-[1.15em] w-[1.15em]" aria-hidden="true" />{{ [t.scanned, code].filter(Boolean).join(" · ") }}
      </span>
      <span v-else-if="code" class="absolute bottom-[1em] left-[1em] flex h-[2.65em] items-center rounded-full bg-white/90 px-[1em] text-[0.75em] font-bold tracking-[0.04em]">{{ code }}</span>
    </div>

    <div class="flex flex-col gap-[0.5em] px-[1.25em] pt-[1.4em]">
      <h1 class="text-[2.1em] font-semibold leading-[1.1] [font-family:var(--t-heading)]">{{ title }}</h1>
      <span v-if="x.row?.line" class="text-[0.88em] text-[#5B5470]">{{ x.row.line }}</span>
    </div>

    <!-- Narration -->
    <div v-if="narration" class="px-[1em] pt-[1.1em]">
      <NarrationPlayer :key="narration.url" :url="narration.url" :language="language" :default-language="defaultLanguage" />
    </div>

    <!-- Texts -->
    <section v-if="summary || description || moreTexts.length" class="flex flex-col gap-[0.75em] px-[1.25em] pt-[1.4em]">
      <p v-if="summary" class="text-[1.25em] font-medium leading-[1.5] [font-family:var(--t-heading)]">{{ summary.text }}</p>
      <p v-if="description" class="whitespace-pre-line text-[0.94em] leading-[1.65] text-[#3A3450]">{{ description.text }}</p>
      <p v-for="b in moreTexts" :key="b.label" class="whitespace-pre-line text-[0.88em] leading-[1.6] text-[#3A3450]">{{ b.type === "text" ? b.value?.text : "" }}</p>
    </section>

    <!-- Next on a route -->
    <div v-if="x.next" class="px-[1em] pt-[1.4em]">
      <button type="button" class="flex w-full items-center gap-[0.75em] rounded-[1em] bg-[#EDE7F7] p-[0.75em] text-start" @click="emit('open', x.next.target)">
        <span class="flex h-[3.5em] w-[3.5em] flex-none items-center justify-center overflow-hidden rounded-[0.75em] bg-white">
          <img v-if="x.next.image" :src="x.next.image" alt="" class="h-full w-full object-cover" />
          <LayoutGrid v-else class="h-[1.4em] w-[1.4em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]">
          <span class="text-[0.75em] font-bold uppercase tracking-[0.05em] text-[#4C1D8B]">{{ t.nextOnRoute }} · {{ x.next.route }}</span>
          <strong class="text-[0.94em]">{{ x.next.title }}</strong>
          <span class="text-[0.82em] text-[#5B5470]">{{ x.next.line }}</span>
        </span>
        <ChevronRight class="h-[1.2em] w-[1.2em] flex-none text-[#4C1D8B] rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </div>

    <!-- Details -->
    <section v-if="code || x.place" class="gx-section">
      <h2 class="gx-h2">{{ t.facts }}</h2>
      <div class="overflow-hidden rounded-[1em] border border-[#E7E2EF] bg-white">
        <div v-if="code" class="gx-fact"><span class="text-[#5B5470]">{{ t.codeLabel }}</span><strong class="text-end">{{ code }}</strong></div>
        <div v-if="x.place" class="gx-fact"><span class="text-[#5B5470]">{{ t.location }}</span><strong class="text-end">{{ x.place }}</strong></div>
      </div>
    </section>

    <!-- Where it is -->
    <section v-if="x.floor?.plan && x.floorId" class="gx-section">
      <div class="flex items-baseline justify-between px-[0.25em]">
        <h2 class="gx-h2 !px-0">{{ t.whereIsIt }}</h2>
        <button type="button" class="text-[0.88em] font-semibold text-[#4C1D8B]" @click="emit('plan', x.floorId!)">{{ t.floorPlan }} ›</button>
      </div>
      <div class="rounded-[1em] border border-[#E7E2EF] bg-white p-[0.5em]">
        <div class="relative w-full" :style="{ aspectRatio: String(x.floor.plan.ratio) }">
          <img :src="x.floor.plan.url" :alt="`${t.floorPlan}: ${x.floorTitle ?? ''}`" class="absolute inset-0 h-full w-full object-contain" />
          <span
            v-for="e in x.floor.exhibits.filter((p) => p.at)"
            :key="e.target.id"
            class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#4C1D8B]"
            :class="e.target.id === poiId ? 'z-[1] h-[1.15em] w-[1.15em] ring-4 ring-[#4C1D8B]/25' : 'h-[0.6em] w-[0.6em] opacity-[0.2]'"
            :style="{ left: `${e.at!.x * 100}%`, top: `${e.at!.y * 100}%` }"
          ></span>
        </div>
      </div>
    </section>

    <!-- In the same room -->
    <section v-if="x.sameRoom.length" class="gx-section">
      <h2 class="gx-h2">{{ t.sameRoom }}</h2>
      <div class="-mx-[1em] flex gap-[0.6em] overflow-x-auto px-[1em] [scrollbar-width:none]">
        <button
          v-for="e in x.sameRoom"
          :key="e.target.id"
          type="button"
          class="flex w-[calc(50%-0.3em)] flex-none flex-col overflow-hidden rounded-[0.9em] border border-[#E7E2EF] bg-white text-start"
          @click="emit('open', e.target)"
        >
          <span class="relative block h-[7.5em] bg-[#E9E4DA]">
            <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
            <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[1.6em] w-[1.6em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
          </span>
          <span class="flex flex-col gap-[0.15em] px-[0.75em] py-[0.6em]">
            <strong class="text-[0.88em] leading-snug">{{ e.title }}</strong>
            <span v-if="e.code" class="text-[0.75em] text-[#5B5470]">{{ e.code }}</span>
          </span>
        </button>
      </div>
    </section>
  </article>
</template>

<style scoped>
.gx {
  background: #f7f4fb;
  color: #030712;
}
.gx-section {
  display: flex;
  flex-direction: column;
  gap: 0.75em;
  padding: 1.75em 1em 0;
}
.gx-h2 {
  padding: 0 0.25em;
  font-family: var(--t-heading);
  font-size: 1.25em;
  font-weight: 600;
}
.gx-fact {
  display: flex;
  justify-content: space-between;
  gap: 0.75em;
  padding: 0.75em 1em;
  font-size: 0.88em;
}
.gx-fact + .gx-fact {
  border-top: 1px solid #f1eef6;
}
</style>
