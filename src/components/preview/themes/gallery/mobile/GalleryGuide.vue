<script setup lang="ts">
/*
 * One guide on a phone with the Gallery House theme (owner design "Gallery House — οδηγός (κινητό)", D-152): a tall
 * hero with its title; "Start the guide"; what it includes and its introduction (then its own text, when it has
 * some); its route, exhibits and events; and where in the museum its exhibits are, floor by floor on the plans.
 */
import { computed, ref } from "vue";
import { ArrowLeft, BookOpen, ChevronRight, Headphones, LayoutGrid, Route as RouteIcon } from "lucide-vue-next";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { guideContent } from "../content";

const props = defineProps<{ ctx: PreviewContext; museumId: string; guideId: string; model: PreviewModel | null; language: string | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; back: []; plan: [floorId: string] }>();

const t = computed(() => previewStrings(props.ctx.language));
const g = computed(() => guideContent(props.ctx, props.museumId, props.guideId));
/** The guide's own text blocks, which the design has no place for but which are its content. */
const story = computed<PreviewModel | null>(() => {
  const blocks = props.model?.blocks.filter((b) => b.type === "story") ?? [];
  return props.model && blocks.length ? { ...props.model, title: null, blocks } : null;
});
const SHOWN = 6;
const allShown = ref(false);
const exhibits = computed(() => (allShown.value ? g.value.exhibits : g.value.exhibits.slice(0, SHOWN)));
const start = computed(() => g.value.routes[0]?.target ?? g.value.exhibits[0]?.target ?? null);
</script>

<template>
  <article class="gd min-h-full pb-[2em]">
    <!-- Hero -->
    <div class="relative flex h-[25em] items-center justify-center overflow-hidden bg-[#E4DDEF]">
      <img v-if="g.image" :src="g.image" alt="" class="absolute inset-0 h-full w-full object-cover" />
      <BookOpen v-else class="h-[7em] w-[7em] text-[#6B5A8E]" :stroke-width="1" aria-hidden="true" />
      <div class="absolute inset-x-0 bottom-0 h-[12.5em] bg-gradient-to-b from-[rgba(3,7,18,0)] to-[rgba(3,7,18,0.82)]"></div>
      <div class="absolute inset-x-[1em] top-[0.9em] flex items-center gap-[0.5em]">
        <button type="button" class="flex h-[2.75em] w-[2.75em] items-center justify-center rounded-full bg-white" :aria-label="t.back" @click="emit('back')">
          <ArrowLeft class="h-[1.15em] w-[1.15em] rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <span class="flex-1"></span>
        <span class="flex h-[2.75em] min-w-[2.75em] items-center justify-center rounded-full bg-[#030712] px-[0.85em] text-[0.82em] font-bold uppercase text-white">{{ language ?? "—" }}</span>
      </div>
      <div class="absolute inset-x-[1.25em] bottom-[1.4em] flex flex-col gap-[0.6em]">
        <span class="self-start rounded-full bg-white/20 px-[0.85em] py-[0.35em] text-[0.75em] font-semibold text-white backdrop-blur-sm">{{ [t.guide, g.minutes ? `≈ ${g.minutes}′` : null].filter(Boolean).join(" · ") }}</span>
        <h1 class="text-[2.25em] font-semibold leading-[1.08] text-white [font-family:var(--t-heading)]">{{ g.title }}</h1>
      </div>
    </div>

    <div v-if="start" class="px-[1em] pt-[1.1em]">
      <button type="button" class="flex h-[3.5em] w-full items-center justify-center gap-[0.6em] rounded-[0.9em] bg-[#4C1D8B] text-[1em] font-bold text-white" @click="emit('open', start)">
        <Headphones class="h-[1.25em] w-[1.25em]" aria-hidden="true" />{{ t.startGuide }}
      </button>
    </div>

    <section class="flex flex-col gap-[0.75em] px-[1.25em] pt-[1.4em]">
      <template v-if="g.includes.length">
        <span class="text-[0.75em] font-bold uppercase tracking-[0.08em] text-[#5B5470]">{{ t.includes }}</span>
        <span class="flex flex-wrap gap-[0.4em]">
          <span v-for="i in g.includes" :key="i" class="flex h-[2.45em] items-center rounded-full bg-[#EDE7F7] px-[0.8em] text-[0.82em] font-semibold text-[#3A2A5C]">{{ i }}</span>
        </span>
      </template>
      <p v-if="g.summary" class="mt-[0.4em] text-[0.94em] leading-[1.65] text-[#3A3450]">{{ g.summary }}</p>
      <div v-if="story" class="text-[0.94em] text-[#3A3450]"><ResourceContent :model="story" :wide="false" bare navigable @open="emit('open', $event)" /></div>
    </section>

    <!-- Route -->
    <section v-if="g.routes.length" class="gd-section">
      <h2 class="gd-h2">{{ g.routes.length > 1 ? t.routes : t.route }}</h2>
      <button v-for="r in g.routes" :key="r.target.id" type="button" class="gd-card flex items-center gap-[0.75em] p-[0.6em] text-start" @click="emit('open', r.target)">
        <span class="flex h-[4em] w-[4em] flex-none items-center justify-center overflow-hidden rounded-[0.75em] bg-[#E9E4DA]">
          <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
          <RouteIcon v-else class="h-[1.6em] w-[1.6em] text-[#7A7060]" :stroke-width="1.5" aria-hidden="true" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.25em]">
          <strong class="text-[0.94em] leading-snug">{{ r.title }}</strong>
          <span class="text-[0.75em] text-[#5B5470]">{{ r.line }}</span>
          <span v-if="r.audio" class="flex items-center gap-[0.3em] text-[0.7em] font-bold text-[#4C1D8B]"><Headphones class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.withAudio }}</span>
        </span>
        <ChevronRight class="h-[1.2em] w-[1.2em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </section>

    <!-- Exhibits -->
    <section v-if="g.exhibits.length" class="gd-section">
      <div class="flex items-baseline justify-between px-[0.25em]">
        <h2 class="gd-h2 !px-0">{{ t.exhibits }}</h2>
        <span class="text-[0.82em] text-[#5B5470]">{{ t.nOfM(exhibits.length, g.exhibits.length) }}</span>
      </div>
      <div class="grid grid-cols-2 gap-[0.6em]">
        <button v-for="e in exhibits" :key="e.target.id" type="button" class="gd-card flex flex-col overflow-hidden text-start" @click="emit('open', e.target)">
          <span class="relative block h-[8.1em] bg-[#E9E4DA]">
            <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
            <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[1.8em] w-[1.8em] -translate-x-1/2 -translate-y-1/2 text-[#7A7060]" :stroke-width="1.5" aria-hidden="true" />
          </span>
          <span class="flex flex-col gap-[0.2em] px-[0.75em] py-[0.6em]">
            <strong class="text-[0.88em] leading-[1.3]">{{ e.title }}</strong>
            <span v-if="e.line" class="text-[0.75em] text-[#5B5470]">{{ e.line }}</span>
          </span>
        </button>
      </div>
      <button v-if="g.exhibits.length > SHOWN && !allShown" type="button" class="flex min-h-[2.75em] items-center self-center text-[0.88em] font-bold" @click="allShown = true">
        {{ t.allGuideExhibits(g.exhibits.length) }} ›
      </button>
    </section>

    <!-- Events -->
    <section v-if="g.events.length" class="gd-section">
      <h2 class="gd-h2">{{ t.events }}</h2>
      <button v-for="e in g.events" :key="e.target.id" type="button" class="gd-card flex items-center gap-[0.9em] p-[0.75em] text-start" @click="emit('open', e.target)">
        <span class="flex h-[3.75em] w-[3.5em] flex-none flex-col items-center justify-center gap-[0.1em] rounded-[0.75em] bg-[#EDE7F7] text-[#4C1D8B]">
          <strong class="text-[1em] leading-none">{{ e.day }}</strong>
          <span class="text-[0.62em] font-bold tracking-[0.06em]">{{ e.month }}</span>
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]">
          <strong class="text-[0.94em] leading-snug">{{ e.title }}</strong>
          <span class="truncate text-[0.75em] text-[#5B5470]">{{ e.line }}</span>
        </span>
        <ChevronRight class="h-[1.2em] w-[1.2em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </section>

    <!-- Where in the museum -->
    <section v-if="g.floors.length" class="gd-section">
      <div class="flex items-baseline justify-between gap-[0.75em] px-[0.25em]">
        <h2 class="gd-h2 !px-0">{{ t.whereInMuseum }}</h2>
        <span v-if="g.roomsLabel" class="text-[0.82em] text-[#5B5470]">{{ g.roomsLabel }}</span>
      </div>
      <div v-for="f in g.floors" :key="f.id" class="flex flex-col gap-[0.4em]">
        <span class="text-[0.75em] font-bold uppercase text-[#5B5470]">{{ f.label }}</span>
        <button type="button" class="gd-card p-[0.5em]" :aria-label="`${t.floorPlan}: ${f.label}`" @click="emit('plan', f.id)">
          <span v-if="f.plan.plan" class="relative block w-full" :style="{ aspectRatio: String(f.plan.plan.ratio) }">
            <img :src="f.plan.plan.url" alt="" class="absolute inset-0 h-full w-full object-contain" />
            <span
              v-for="e in f.plan.exhibits.filter((x) => x.at)"
              :key="e.target.id"
              class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#4C1D8B]"
              :class="g.exhibitIds.has(e.target.id) ? 'h-[0.85em] w-[0.85em]' : 'h-[0.6em] w-[0.6em] opacity-[0.15]'"
              :style="{ left: `${e.at!.x * 100}%`, top: `${e.at!.y * 100}%` }"
            ></span>
          </span>
          <span v-else class="block py-[1.5em] text-center text-[0.82em] text-[#5B5470]">{{ f.plan.roomsLabel ?? f.label }}</span>
        </button>
      </div>
    </section>
  </article>
</template>

<style scoped>
.gd {
  background: #f7f4fb;
  color: #030712;
}
.gd-section {
  display: flex;
  flex-direction: column;
  gap: 0.75em;
  padding: 1.75em 1em 0;
}
.gd-h2 {
  padding: 0 0.25em;
  font-family: var(--t-heading);
  font-size: 1.25em;
  font-weight: 600;
}
.gd-card {
  border-radius: 1em;
  border: 1px solid #e7e2ef;
  background: #fff;
}
</style>
