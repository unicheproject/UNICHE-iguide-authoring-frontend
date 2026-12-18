<script setup lang="ts">
/*
 * One guide on the web with the Gallery House theme (owner design "Gallery House — οδηγός web", D-155): the crumbs;
 * a card with its time, title, summary, what it includes, "Start the guide" and the phone hint beside its image; its
 * own text; its route and events beside where its exhibits are, floor by floor; then its exhibits, eight at first.
 */
import { computed, ref } from "vue";
import { BookOpen, ChevronRight, Headphones, LayoutGrid, QrCode, Route as RouteIcon } from "lucide-vue-next";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import PlanImage from "../PlanImage.vue";
import { guideContent } from "../content";
import "./web.css";

const props = defineProps<{ ctx: PreviewContext; museumId: string; guideId: string; model: PreviewModel | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: []; guides: []; plan: [floorId: string | null] }>();

const t = computed(() => previewStrings(props.ctx.language));
const g = computed(() => guideContent(props.ctx, props.museumId, props.guideId));
const story = computed<PreviewModel | null>(() => {
  const blocks = props.model?.blocks.filter((b) => b.type === "story") ?? [];
  return props.model && blocks.length ? { ...props.model, title: null, blocks } : null;
});
const SHOWN = 8;
const allShown = ref(false);
const exhibits = computed(() => (allShown.value ? g.value.exhibits : g.value.exhibits.slice(0, SHOWN)));
const start = computed(() => g.value.routes[0]?.target ?? g.value.exhibits[0]?.target ?? null);
</script>

<template>
  <article class="gw pb-[3em] pt-[1.8em]">
    <div class="gw-page flex flex-col gap-[2.6em]">
      <div class="flex flex-col gap-[1.2em]">
        <nav class="gw-crumbs" :aria-label="t.home">
          <button type="button" @click="emit('home')">{{ t.home }}</button><span aria-hidden="true">›</span>
          <button type="button" @click="emit('guides')">{{ t.guides }}</button><span aria-hidden="true">›</span><span>{{ g.title }}</span>
        </nav>
        <section class="gw-card grid min-h-[24em] grid-cols-2 overflow-hidden">
          <div class="flex flex-col justify-center gap-[1em] p-[2.6em]">
            <span class="self-start rounded-full bg-[#030712] px-[0.8em] py-[0.3em] text-[0.75em] font-bold text-white">{{ [t.guide, g.minutes ? `≈ ${g.minutes}′` : null].filter(Boolean).join(" · ") }}</span>
            <h1 class="gw-h1">{{ g.title }}</h1>
            <p v-if="g.summary" class="text-[1.05em] leading-[1.6] text-[#3A3450]">{{ g.summary }}</p>
            <template v-if="g.includes.length">
              <span class="gw-muted text-[0.75em] font-bold uppercase tracking-[0.08em]">{{ t.includes }}</span>
              <span class="flex flex-wrap gap-[0.35em]"><span v-for="i in g.includes" :key="i" class="gw-chip">{{ i }}</span></span>
            </template>
            <div class="flex flex-col items-start gap-[0.6em] pt-[0.4em]">
              <button v-if="start" type="button" class="gw-primary" @click="emit('open', start)"><Headphones class="h-[1.15em] w-[1.15em]" aria-hidden="true" />{{ t.startGuide }}</button>
              <span class="flex items-center gap-[0.6em] rounded-[0.8em] border border-[#E7E2EF] px-[1em] py-[0.7em] text-[0.82em] text-[#3A3450]"><QrCode class="h-[1.3em] w-[1.3em] text-[#030712]" aria-hidden="true" />{{ t.guideQrNote }}</span>
            </div>
          </div>
          <div class="relative bg-[#E4DDEF]">
            <img v-if="g.image" :src="g.image" alt="" class="absolute inset-0 h-full w-full object-cover" />
            <BookOpen v-else class="absolute left-1/2 top-1/2 h-[7em] w-[7em] -translate-x-1/2 -translate-y-1/2 text-[#6B5A8E]" :stroke-width="1" aria-hidden="true" />
          </div>
        </section>
      </div>

      <div v-if="story" class="max-w-[46em] text-[1.02em] text-[#3A3450]"><ResourceContent :model="story" :wide="true" bare navigable @open="emit('open', $event)" /></div>

      <div v-if="g.routes.length || g.events.length || g.floors.length" class="grid grid-cols-2 items-start gap-[2.5em]">
        <div class="flex flex-col gap-[2.4em]">
          <section v-if="g.routes.length" class="flex flex-col gap-[0.9em]">
            <h2 class="gw-h2">{{ g.routes.length > 1 ? t.routes : t.route }}</h2>
            <button v-for="r in g.routes" :key="r.target.id" type="button" class="gw-card flex items-center gap-[0.9em] p-[0.7em] text-start" @click="emit('open', r.target)">
              <span class="flex h-[4em] w-[4em] flex-none items-center justify-center overflow-hidden rounded-[0.75em] bg-[#E9E4DA]">
                <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
                <RouteIcon v-else class="h-[1.5em] w-[1.5em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
              </span>
              <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]">
                <strong>{{ r.title }}</strong>
                <span class="gw-muted text-[0.85em]">{{ r.line }}</span>
                <span v-if="r.audio" class="flex items-center gap-[0.3em] text-[0.75em] font-bold text-[#4C1D8B]"><Headphones class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.withAudio }}</span>
              </span>
              <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </section>
          <section v-if="g.events.length" class="flex flex-col gap-[0.9em]">
            <h2 class="gw-h2">{{ t.events }}</h2>
            <button v-for="e in g.events" :key="e.target.id" type="button" class="gw-card flex items-center gap-[1em] p-[0.8em] text-start" @click="emit('open', e.target)">
              <span class="flex h-[3.8em] w-[3.8em] flex-none flex-col items-center justify-center rounded-[0.75em] bg-[#EDE7F7] text-[#4C1D8B]">
                <strong class="leading-none">{{ e.day }}</strong><span class="mt-[0.2em] text-[0.65em] font-bold">{{ e.month }}</span>
              </span>
              <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]"><strong>{{ e.title }}</strong><span class="gw-muted truncate text-[0.85em]">{{ e.line }}</span></span>
              <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </section>
        </div>
        <section v-if="g.floors.length" class="flex flex-col gap-[0.9em]">
          <div class="gw-head !mb-0">
            <h2 class="gw-h2">{{ t.whereInMuseum }}</h2>
            <button type="button" class="gw-more" @click="emit('plan', g.floors[0].id)">{{ t.openPlanLink }} ›</button>
          </div>
          <div class="grid gap-[0.8em]" :class="g.floors.length > 1 ? 'grid-cols-2' : 'grid-cols-1'">
            <div v-for="f in g.floors" :key="f.id" class="flex flex-col gap-[0.4em]">
              <span class="gw-muted text-[0.75em] font-bold uppercase">{{ f.label }}</span>
              <button type="button" class="gw-card p-[0.6em]" :aria-label="`${t.floorPlan}: ${f.label}`" @click="emit('plan', f.id)">
                <PlanImage :floor="f.plan" alt="" :exhibit-on="(e) => g.exhibitIds.has(e.target.id)" />
              </button>
            </div>
          </div>
        </section>
      </div>

      <section v-if="g.exhibits.length">
        <div class="gw-head">
          <h2 class="gw-h2">{{ t.exhibits }}</h2>
          <button v-if="g.exhibits.length > SHOWN && !allShown" type="button" class="gw-more" @click="allShown = true">{{ t.allGuideExhibits(g.exhibits.length) }} ›</button>
        </div>
        <div class="grid grid-cols-4 gap-[1em]">
          <button v-for="e in exhibits" :key="e.target.id" type="button" class="gw-card flex flex-col overflow-hidden text-start" @click="emit('open', e.target)">
            <span class="gw-tile h-[11em]">
              <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
              <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[2em] w-[2em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.25" aria-hidden="true" />
            </span>
            <span class="flex flex-col gap-[0.2em] p-[0.9em]"><strong class="leading-snug">{{ e.title }}</strong><span v-if="e.line" class="gw-muted text-[0.8em]">{{ e.line }}</span></span>
          </button>
        </div>
      </section>
    </div>
  </article>
</template>
