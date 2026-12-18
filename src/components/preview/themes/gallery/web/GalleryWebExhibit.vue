<script setup lang="ts">
/*
 * One exhibit on the web with the Gallery House theme (owner design "Gallery House — έκθεμα web", D-155): the
 * crumbs; its image with its code beside its room line, title, narration, texts, details and the next stop on a
 * route; then where it is on its floor's plan beside the other exhibits in its room. Period and material have no
 * fields (G-047).
 */
import { computed } from "vue";
import { ChevronRight, LayoutGrid } from "lucide-vue-next";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { usePoiPage } from "../../aegean/usePoiPage";
import NarrationPlayer from "../NarrationPlayer.vue";
import PlanImage from "../PlanImage.vue";
import { exhibitContent } from "../content";
import "./web.css";

const props = defineProps<{
  model: PreviewModel;
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
  museumId: string;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: []; collection: []; plan: [floorId: string] }>();

const { t, ctx, poiId, hero, summary, description, moreTexts, media } = usePoiPage(props);
const x = computed(() => (poiId.value ? exhibitContent(ctx.value, props.museumId, poiId.value) : null));
const code = computed(() => x.value?.row?.code ?? null);
const title = computed(() => props.model.title?.text ?? x.value?.row?.title ?? "");
const narration = computed(() => {
  const b = media.value.find((m) => m.type === "audio");
  return b && b.type === "audio" ? { url: b.url } : null;
});
</script>

<template>
  <article v-if="x" class="gw pb-[3em] pt-[1.8em]">
    <div class="gw-page flex flex-col gap-[2.6em]">
      <div class="flex flex-col gap-[1.2em]">
        <nav class="gw-crumbs" :aria-label="t.home">
          <button type="button" @click="emit('home')">{{ t.home }}</button><span aria-hidden="true">›</span>
          <button type="button" @click="emit('collection')">{{ t.collection }}</button><span aria-hidden="true">›</span><span>{{ title }}</span>
        </nav>
        <div class="grid grid-cols-2 items-start gap-[2.5em]">
          <div class="relative aspect-[29/31] overflow-hidden rounded-[1.4em] bg-[#E9E4DA]">
            <img v-if="hero" :src="hero.url" :alt="hero.alt ?? ''" class="absolute inset-0 h-full w-full object-cover" />
            <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[5em] w-[5em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1" aria-hidden="true" />
            <span v-if="code" class="absolute left-[1em] top-[1em] rounded-[0.5em] bg-white/90 px-[0.6em] py-[0.25em] text-[0.8em] font-bold tracking-[0.04em]">{{ code }}</span>
          </div>
          <div class="flex flex-col gap-[1.1em]">
            <span v-if="x.place" class="gw-muted text-[0.9em]">{{ x.place }}</span>
            <h1 class="gw-h1 -mt-[0.3em]">{{ title }}</h1>
            <NarrationPlayer v-if="narration" :key="narration.url" :url="narration.url" :language="language" :default-language="defaultLanguage" />
            <p v-if="summary" class="text-[1.4em] font-medium leading-[1.45] [font-family:var(--t-heading)]">{{ summary.text }}</p>
            <p v-if="description" class="whitespace-pre-line leading-[1.7] text-[#3A3450]">{{ description.text }}</p>
            <p v-for="b in moreTexts" :key="b.label" class="whitespace-pre-line text-[0.92em] leading-[1.6] text-[#3A3450]">{{ b.type === "text" ? b.value?.text : "" }}</p>
            <div v-if="code || x.place" class="gw-card overflow-hidden">
              <div v-if="code" class="gw-fact"><span class="gw-muted">{{ t.codeLabel }}</span><strong>{{ code }}</strong></div>
              <div v-if="x.place" class="gw-fact"><span class="gw-muted">{{ t.location }}</span><strong class="text-end">{{ x.place }}</strong></div>
            </div>
            <button v-if="x.next" type="button" class="flex w-full items-center gap-[0.9em] rounded-[1em] bg-[#EDE7F7] p-[0.75em] text-start" @click="emit('open', x.next.target)">
              <span class="flex h-[3.6em] w-[3.6em] flex-none items-center justify-center overflow-hidden rounded-[0.7em] bg-white">
                <img v-if="x.next.image" :src="x.next.image" alt="" class="h-full w-full object-cover" />
                <LayoutGrid v-else class="h-[1.3em] w-[1.3em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col gap-[0.15em]">
                <span class="text-[0.72em] font-bold uppercase tracking-[0.05em] text-[#4C1D8B]">{{ t.nextOnRoute }} · {{ x.next.route }}</span>
                <strong>{{ x.next.title }}</strong>
                <span class="gw-muted text-[0.82em]">{{ x.next.line }}</span>
              </span>
              <ChevronRight class="h-[1.2em] w-[1.2em] flex-none text-[#4C1D8B] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div v-if="(x.floor?.plan && x.floorId) || x.sameRoom.length" class="grid grid-cols-2 items-start gap-[2.5em]">
        <section v-if="x.floor?.plan && x.floorId" class="flex flex-col gap-[0.9em]">
          <div class="gw-head !mb-0">
            <h2 class="gw-h2">{{ t.whereIsIt }}</h2>
            <button type="button" class="gw-more" @click="emit('plan', x.floorId!)">{{ t.openPlanLink }} ›</button>
          </div>
          <div class="gw-card p-[1em]"><PlanImage :floor="x.floor" :alt="`${t.floorPlan}: ${x.floorTitle ?? ''}`" :chosen="poiId" :exhibit-on="() => false" /></div>
        </section>
        <section v-if="x.sameRoom.length" class="flex flex-col gap-[0.9em]">
          <h2 class="gw-h2">{{ t.sameRoom }}</h2>
          <div class="grid grid-cols-2 gap-[0.8em]">
            <button v-for="e in x.sameRoom.slice(0, 4)" :key="e.target.id" type="button" class="gw-card flex flex-col overflow-hidden text-start" @click="emit('open', e.target)">
              <span class="gw-tile h-[10em]">
                <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
                <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[1.8em] w-[1.8em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.25" aria-hidden="true" />
              </span>
              <span class="flex flex-col gap-[0.15em] px-[0.9em] py-[0.7em]"><strong class="leading-snug">{{ e.title }}</strong><span v-if="e.code" class="gw-muted text-[0.8em]">{{ e.code }}</span></span>
            </button>
          </div>
        </section>
      </div>
    </div>
  </article>
</template>

<style scoped>
.gw-fact {
  display: flex;
  justify-content: space-between;
  gap: 1em;
  padding: 0.8em 1.1em;
  font-size: 0.92em;
}
.gw-fact + .gw-fact {
  border-top: 1px solid #f1eef6;
}
</style>
