<script setup lang="ts">
/*
 * A museum's home on the web with the Gallery House theme (owner design "Gallery House — web", D-155): a two-part
 * hero (its kind, floors and rooms, title, summary, "The collection" and its first route with audio; its image);
 * four counts; About with the phone card beside the floor plan; Guides, Routes, the Collection and Events. Today's
 * hours wait on the content (Q-013).
 */
import { computed, ref } from "vue";
import { BookOpen, ChevronRight, Headphones, LayoutGrid, QrCode, Route as RouteIcon } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import PlanImage from "../PlanImage.vue";
import { floorPlanOf, museumContent } from "../content";
import "./web.css";

const props = defineProps<{ model: PreviewModel; museumId: string; ctx: PreviewContext }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; list: [type: "POI" | "ROUTE" | "GUIDE" | "EVENT"]; plan: [floorId: string] }>();

const t = computed(() => previewStrings(props.ctx.language));
const c = computed(() => museumContent(props.ctx, props.museumId));
const textOf = (label: string): PreviewText => {
  const b = props.model.blocks.find((x) => x.type === "text" && x.label === label);
  return b && b.type === "text" ? b.value : null;
};
const summary = computed(() => textOf("Summary"));
const about = computed(() => textOf("Description") ?? summary.value);
const hero = computed(() => {
  const b = props.model.blocks.find((x) => x.type === "hero");
  return b && b.type === "hero" ? b.image : null;
});
const chip = computed(() =>
  [t.value.museum, c.value.floors.length ? t.value.floorsN(c.value.floors.length) : null, c.value.rooms.length ? t.value.roomsN(c.value.rooms.length) : null]
    .filter(Boolean)
    .join(" · "),
);
const audioRoute = computed(() => c.value.routes.find((r) => r.audio) ?? null);
const counts = computed(() => [
  { key: "GUIDE" as const, n: c.value.guides.length, label: t.value.guides, tone: "#030712" },
  { key: "ROUTE" as const, n: c.value.routes.length, label: t.value.routes, tone: "#B4471F" },
  { key: "POI" as const, n: c.value.exhibits.length, label: t.value.exhibits, tone: "#4C1D8B" },
  { key: "EVENT" as const, n: c.value.events.length, label: t.value.events, tone: "#1F6B45" },
]);
const floors = computed(() =>
  (c.value.floors.length ? c.value.floors.map((f) => f.id) : [props.museumId])
    .map((id) => ({ id, label: titleOf(props.ctx, { type: "PLACE", id }), plan: floorPlanOf(props.ctx, props.museumId, id) }))
    .filter((f) => f.plan.plan),
);
const floor = ref(0);
const plan = computed(() => floors.value[floor.value] ?? floors.value[0] ?? null);
</script>

<template>
  <article class="gw pb-[3em] pt-[2em]">
    <div class="gw-page flex flex-col gap-[3em]">
      <!-- Hero -->
      <section class="grid min-h-[26em] grid-cols-2 overflow-hidden rounded-[1.6em] bg-[#030712] text-white">
        <div class="flex flex-col justify-center gap-[1.1em] p-[3em]">
          <span class="self-start rounded-full bg-white/15 px-[0.8em] py-[0.3em] text-[0.75em] font-bold">{{ chip }}</span>
          <h1 class="text-[3.6em] font-semibold leading-[1.02] [font-family:var(--t-heading)]" :class="{ 'opacity-70': model.title?.missing }">{{ model.title?.text ?? "" }}</h1>
          <p v-if="summary" class="max-w-[30em] text-[1.05em] leading-[1.6] text-white/85">{{ summary.text }}</p>
          <div class="flex flex-wrap gap-[0.6em] pt-[0.4em]">
            <button v-if="c.exhibits.length" type="button" class="flex h-[3.3em] items-center gap-[0.5em] rounded-[0.7em] bg-white px-[1.3em] font-bold text-[#030712]" @click="emit('list', 'POI')">
              <LayoutGrid class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ t.theCollection }}
            </button>
            <button v-if="audioRoute" type="button" class="flex h-[3.3em] items-center gap-[0.5em] rounded-[0.7em] border border-white/60 px-[1.3em] font-bold" @click="emit('open', audioRoute.target)">
              <Headphones class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ audioRoute.title }}
            </button>
          </div>
        </div>
        <div class="relative bg-[#16131F]">
          <img v-if="hero" :src="hero.url" :alt="hero.alt ?? ''" class="absolute inset-0 h-full w-full object-cover" />
          <BookOpen v-else class="absolute left-1/2 top-1/2 h-[6em] w-[6em] -translate-x-1/2 -translate-y-1/2 text-[#E9E4DA]" :stroke-width="1" aria-hidden="true" />
        </div>
      </section>

      <!-- Counts -->
      <section class="-mt-[1em] grid grid-cols-4 gap-[0.75em]">
        <button v-for="k in counts" :key="k.key" type="button" class="gw-card flex items-baseline gap-[0.6em] px-[1.2em] py-[1em] text-start" :disabled="!k.n" @click="emit('list', k.key)">
          <strong class="text-[1.9em] leading-none" :style="{ color: k.tone }">{{ k.n }}</strong>
          <span class="gw-muted text-[0.9em]">{{ k.label }}</span>
        </button>
      </section>

      <!-- About and the floor plan -->
      <section class="grid grid-cols-2 items-start gap-[2.5em]">
        <div class="flex flex-col gap-[1em]">
          <h2 class="gw-h2">{{ t.about }}</h2>
          <p v-if="about" class="text-[1.05em] leading-[1.65] text-[#3A3450]">{{ about.text }}</p>
          <div class="gw-card flex items-center gap-[1em] p-[1em]">
            <span class="flex h-[3.2em] w-[3.2em] flex-none items-center justify-center rounded-[0.8em] bg-[#EDE7F7] text-[#4C1D8B]"><QrCode class="h-[1.5em] w-[1.5em]" aria-hidden="true" /></span>
            <span class="flex flex-col gap-[0.2em]">
              <strong>{{ t.inMuseumPhone }}</strong>
              <span class="gw-muted text-[0.85em]">{{ t.scanLabelHint }}</span>
            </span>
          </div>
        </div>
        <div v-if="plan" class="flex flex-col gap-[1em]">
          <div class="gw-head !mb-0">
            <h2 class="gw-h2">{{ t.floorPlan }}</h2>
            <button type="button" class="gw-more" @click="emit('plan', plan.id)">{{ t.openPlanLink }} ›</button>
          </div>
          <div v-if="floors.length > 1" class="flex flex-wrap gap-[0.5em]">
            <button v-for="(f, i) in floors" :key="f.id" type="button" class="gw-pill h-[2.6em] text-[0.85em]" :class="{ 'is-on': i === floor }" :aria-pressed="i === floor" @click="floor = i">{{ f.label }}</button>
          </div>
          <button type="button" class="gw-card p-[1em]" :aria-label="`${t.openPlanLink}: ${plan.label}`" @click="emit('plan', plan.id)">
            <PlanImage :floor="plan.plan" alt="" />
          </button>
        </div>
      </section>

      <!-- Guides -->
      <section v-if="c.guides.length">
        <div class="gw-head">
          <h2 class="gw-h2">{{ t.guides }}</h2>
          <button type="button" class="gw-more" @click="emit('list', 'GUIDE')">{{ t.allCount(c.guides.length, "m") }} ›</button>
        </div>
        <div class="grid grid-cols-2 gap-[1em]">
          <button v-for="g in c.guides.slice(0, 2)" :key="g.target.id" type="button" class="gw-card grid grid-cols-[2fr_3fr] overflow-hidden text-start" @click="emit('open', g.target)">
            <span class="relative block min-h-[11em] bg-[#E4DDEF]">
              <img v-if="g.image" :src="g.image" alt="" class="absolute inset-0 h-full w-full object-cover" />
              <BookOpen v-else class="absolute left-1/2 top-1/2 h-[3em] w-[3em] -translate-x-1/2 -translate-y-1/2 text-[#6B5A8E]" :stroke-width="1.25" aria-hidden="true" />
              <span class="absolute left-[0.75em] top-[0.75em] rounded-full bg-[#030712] px-[0.8em] py-[0.3em] text-[0.7em] font-bold text-white">{{ t.guide }}</span>
            </span>
            <span class="flex flex-col justify-center gap-[0.6em] p-[1.3em]">
              <strong class="text-[1.45em] font-semibold leading-tight [font-family:var(--t-heading)]">{{ g.title }}</strong>
              <template v-if="g.includes.length">
                <span class="gw-muted text-[0.78em] font-semibold">{{ t.includes }}</span>
                <span class="flex flex-wrap gap-[0.35em]"><span v-for="i in g.includes" :key="i" class="gw-chip">{{ i }}</span></span>
              </template>
            </span>
          </button>
        </div>
      </section>

      <!-- Routes -->
      <section v-if="c.routes.length">
        <div class="gw-head">
          <h2 class="gw-h2">{{ t.routes }}</h2>
          <button type="button" class="gw-more" @click="emit('list', 'ROUTE')">{{ t.allCount(c.routes.length, "f") }} ›</button>
        </div>
        <div class="grid grid-cols-3 gap-[1em]">
          <button v-for="r in c.routes.slice(0, 3)" :key="r.target.id" type="button" class="gw-card flex flex-col overflow-hidden text-start" @click="emit('open', r.target)">
            <span class="gw-tile h-[11em]">
              <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
              <RouteIcon v-else class="absolute left-1/2 top-1/2 h-[2.4em] w-[2.4em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.25" aria-hidden="true" />
              <span v-if="r.audio" class="absolute bottom-[0.75em] left-[0.75em] flex items-center gap-[0.3em] rounded-full bg-[#030712]/85 px-[0.75em] py-[0.3em] text-[0.72em] font-bold text-white"><Headphones class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.withAudio }}</span>
            </span>
            <span class="flex flex-col gap-[0.3em] p-[1em]">
              <strong class="text-[1.3em] font-semibold [font-family:var(--t-heading)]">{{ r.title }}</strong>
              <span class="gw-muted text-[0.82em]">{{ r.line }}</span>
            </span>
          </button>
        </div>
      </section>

      <!-- Collection -->
      <section v-if="c.exhibits.length">
        <div class="gw-head">
          <h2 class="gw-h2">{{ t.collection }}</h2>
          <button type="button" class="gw-more" @click="emit('list', 'POI')">{{ t.allExhibitsN(c.exhibits.length) }} ›</button>
        </div>
        <div class="grid grid-cols-4 gap-[1em]">
          <button v-for="e in c.exhibits.slice(0, 8)" :key="e.target.id" type="button" class="gw-card flex flex-col overflow-hidden text-start" @click="emit('open', e.target)">
            <span class="gw-tile h-[11em]">
              <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
              <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[2em] w-[2em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.25" aria-hidden="true" />
            </span>
            <span class="flex flex-col gap-[0.2em] p-[0.9em]">
              <strong class="leading-snug">{{ e.title }}</strong>
              <span v-if="e.line" class="gw-muted text-[0.8em]">{{ e.line }}</span>
            </span>
          </button>
        </div>
      </section>

      <!-- Events -->
      <section v-if="c.events.length">
        <div class="gw-head">
          <h2 class="gw-h2">{{ t.events }}</h2>
          <button type="button" class="gw-more" @click="emit('list', 'EVENT')">{{ t.allCount(c.events.length, "f") }} ›</button>
        </div>
        <div class="grid grid-cols-3 gap-[1em]">
          <button v-for="e in c.events.slice(0, 3)" :key="e.target.id" type="button" class="gw-card flex items-center gap-[1em] p-[1em] text-start" @click="emit('open', e.target)">
            <span class="flex h-[4em] w-[4em] flex-none flex-col items-center justify-center rounded-[0.8em] bg-[#EDE7F6] text-[#4C1D8B]">
              <strong class="text-[1.2em] leading-none">{{ e.day }}</strong>
              <span class="mt-[0.2em] text-[0.68em] font-bold">{{ e.month }}</span>
            </span>
            <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]">
              <strong class="leading-snug">{{ e.title }}</strong>
              <span class="gw-muted truncate text-[0.82em]">{{ e.line }}</span>
            </span>
            <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  </article>
</template>
