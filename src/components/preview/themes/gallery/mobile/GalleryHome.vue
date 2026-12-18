<script setup lang="ts">
/*
 * A museum's home on a phone with the Gallery House theme (owner design "Gallery House — αρχική κινητού", D-149):
 * the hero (wordmark and language over a near-black band, the museum's kind, floors and rooms, its title and
 * summary); today's hours once the content has them (G-044); "Scan an exhibit" and the code; four counts that lead to
 * their sections; About; the floor plan by floor with the exhibits on it; Guides and the Collection as rails; Routes
 * and Events as rows. The museum's own texts come from the model (the live form in the editor) when it is the
 * museum, else the saved content; what it holds from the saved content.
 */
import { computed, ref } from "vue";
import { ChevronRight, Grid3x3, Headphones, LayoutGrid, QrCode, Route as RouteIcon, BookOpen } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { museumContent } from "../content";

const props = defineProps<{ model: PreviewModel; museumId: string; ctx: PreviewContext; brand: string; language: string | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; list: [type: "POI" | "ROUTE" | "GUIDE" | "EVENT"]; scan: []; plan: [floorId: string] }>();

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

const counts = computed(() => [
  { key: "guides", n: c.value.guides.length, label: t.value.guides, tone: "#030712" },
  { key: "routes", n: c.value.routes.length, label: t.value.routes, tone: "#B4471F" },
  { key: "objects", n: c.value.exhibits.length, label: t.value.exhibits, tone: "#4C1D8B" },
  { key: "events", n: c.value.events.length, label: t.value.events, tone: "#1F6B45" },
]);
const sections = ref<Record<string, HTMLElement | null>>({});
const setSection = (key: string) => (el: unknown) => (sections.value[key] = el as HTMLElement | null);
const goTo = (key: string) => sections.value[key]?.scrollIntoView({ behavior: "smooth", block: "start" });

// The floor plan: a chip per floor that has a plan (the museum's own plan when it has no floors). -------------------

const plans = computed(() => {
  const d = props.ctx.data;
  const planOf = (placeId: string) => d.floorPlans.find((f) => f.placeId === placeId);
  const levels = c.value.floors.length ? c.value.floors.map((f) => f.id) : [props.museumId];
  return levels.flatMap((id) => {
    const plan = planOf(id);
    const asset = plan ? d.assets.find((a) => a.id === plan.assetId) : undefined;
    if (!plan || !asset) return [];
    const exhibitIds = new Set(c.value.exhibits.map((e) => e.target.id));
    return [
      {
        placeId: id,
        label: titleOf(props.ctx, { type: "PLACE", id }),
        url: asset.url,
        ratio: plan.width && plan.height ? plan.width / plan.height : asset.width && asset.height ? asset.width / asset.height : 4 / 3,
        dots: plan.positions
          .filter((p) => p.resourceType === "POI" && exhibitIds.has(p.resourceId))
          .map((p) => ({ key: p.resourceId, x: p.x, y: p.y, title: titleOf(props.ctx, { type: "POI", id: p.resourceId }) })),
      },
    ];
  });
});
const floor = ref(0);
const plan = computed(() => plans.value[floor.value] ?? plans.value[0] ?? null);
</script>

<template>
  <article class="gh-home min-h-full pb-[1.6em]">
    <!-- Hero -->
    <header class="relative flex h-[27.5em] flex-col overflow-hidden bg-[#030712] text-white">
      <img v-if="hero" :src="hero.url" :alt="hero.alt" class="absolute inset-0 h-full w-full object-cover opacity-45" />
      <div class="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,7,18,0.55)_0%,rgba(3,7,18,0.1)_35%,rgba(3,7,18,0.85)_100%)]" aria-hidden="true"></div>
      <div class="relative flex items-center gap-[0.5em] px-[1em] pt-[0.9em]">
        <span class="truncate text-[1.06em] font-semibold [font-family:var(--t-heading)]">{{ brand }}</span>
        <span class="flex-1"></span>
        <span class="flex h-[2.75em] min-w-[2.75em] items-center justify-center rounded-full border-[1.5px] border-white/70 px-[0.85em] text-[0.82em] font-bold uppercase">{{ language ?? "—" }}</span>
      </div>
      <div class="relative mt-auto flex flex-col gap-[0.75em] px-[1.25em] pb-[1.75em]">
        <span class="self-start rounded-full bg-white/[0.16] px-[0.65em] py-[0.25em] text-[0.75em] font-semibold">{{ chip }}</span>
        <h1 class="text-[2.75em] font-semibold leading-[1.05] [font-family:var(--t-heading)] [text-wrap:balance]" :class="{ 'gh-missing': model.title?.missing }">{{ model.title?.text }}</h1>
        <p v-if="summary" class="max-w-[19em] text-[0.94em] leading-normal text-[#D8D4E2]" :class="{ 'gh-missing': summary.missing }">{{ summary.text }}</p>
      </div>
    </header>

    <!-- Scan an exhibit, or type its code -->
    <div class="px-[1em] pt-[1.25em]">
      <button type="button" class="flex w-full items-center gap-[0.9em] rounded-[1.1em] bg-[#4C1D8B] p-[1em] text-start text-white" @click="emit('scan')">
        <span class="flex h-[3.5em] w-[3.5em] flex-none items-center justify-center rounded-[0.9em] bg-white/[0.14]"><QrCode class="h-[1.6em] w-[1.6em]" aria-hidden="true" /></span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.2em]">
          <strong class="text-[1em]">{{ t.scanExhibit }}</strong>
          <span class="text-[0.82em] leading-snug text-[#DCD2F0]">{{ t.scanHint }}</span>
        </span>
        <ChevronRight class="h-[1.3em] w-[1.3em] flex-none rtl:-scale-x-100" aria-hidden="true" />
      </button>
      <button type="button" class="flex min-h-[2.75em] w-full items-center justify-center gap-[0.4em] text-[0.82em] font-semibold text-[#4C1D8B]" @click="emit('scan')">
        <Grid3x3 class="h-[1.2em] w-[1.2em]" aria-hidden="true" />{{ t.typeCode }}
      </button>
    </div>

    <!-- At a glance -->
    <div class="grid grid-cols-2 gap-[0.5em] px-[1em] pt-[0.5em]">
      <button v-for="n in counts" :key="n.key" type="button" class="gh-card flex items-baseline gap-[0.5em] px-[0.9em] py-[0.75em] text-start disabled:cursor-default" :disabled="!n.n" @click="goTo(n.key)">
        <strong class="text-[1.38em] leading-none" :style="{ color: n.tone }">{{ n.n }}</strong>
        <span class="truncate text-[0.75em] text-[#5B5470]">{{ n.label }}</span>
      </button>
    </div>

    <!-- About -->
    <section v-if="about" class="flex flex-col gap-[0.75em] px-[1.25em] pt-[1.75em]">
      <h2 class="gh-h2">{{ t.about }}</h2>
      <p class="whitespace-pre-line text-[0.94em] leading-[1.65] text-[#3A3450]" :class="{ 'gh-missing': about.missing }">{{ about.text }}</p>
    </section>

    <!-- Floor plan -->
    <section v-if="plan" class="gh-section">
      <div class="gh-head">
        <h2 class="gh-h2">{{ t.floorPlan }}</h2>
        <button type="button" class="gh-more" @click="emit('plan', plan.placeId)">{{ t.openPlan }} ›</button>
      </div>
      <div v-if="plans.length > 1" class="flex gap-[0.5em]" role="group" :aria-label="t.floorPlan">
        <button
          v-for="(p, i) in plans"
          :key="p.placeId"
          type="button"
          class="h-[2.5em] rounded-full border-[1.5px] px-[0.9em] text-[0.82em] font-semibold"
          :class="floor === i ? 'border-[#030712] bg-[#030712] text-white' : 'border-[#DCD5E8] bg-white text-[#030712]'"
          :aria-pressed="floor === i"
          @click="floor = i"
        >
          {{ p.label }}
        </button>
      </div>
      <div class="gh-card p-[0.6em]">
        <div class="relative w-full overflow-hidden rounded-[0.6em]" :style="{ aspectRatio: String(plan.ratio) }">
          <img :src="plan.url" :alt="`${t.floorPlan}: ${plan.label}`" class="absolute inset-0 h-full w-full object-contain" />
          <button
            v-for="d in plan.dots"
            :key="d.key"
            type="button"
            class="absolute h-[0.9em] w-[0.9em] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#4C1D8B] shadow-[0_1px_3px_rgba(3,7,18,0.3)]"
            :style="{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }"
            :aria-label="d.title"
            :title="d.title"
            @click="emit('open', { type: 'POI', id: d.key })"
          ></button>
        </div>
      </div>
    </section>

    <!-- Guides -->
    <section v-if="c.guides.length" :ref="setSection('guides')" class="gh-section">
      <div class="gh-head">
        <h2 class="gh-h2">{{ t.guides }}</h2>
        <button type="button" class="gh-more" @click="emit('list', 'GUIDE')">{{ t.allCount(c.guides.length, "m") }}</button>
      </div>
      <div class="gh-rail">
        <button v-for="g in c.guides" :key="g.target.id" type="button" class="gh-card flex w-[16.9em] flex-none flex-col overflow-hidden text-start" @click="emit('open', g.target)">
          <span class="relative block h-[7.5em] bg-[#E4DCF0]">
            <img v-if="g.image" :src="g.image" alt="" class="h-full w-full object-cover" />
            <BookOpen v-else class="absolute left-1/2 top-1/2 h-[2em] w-[2em] -translate-x-1/2 -translate-y-1/2 text-[#6E5A9A]" :stroke-width="1.5" aria-hidden="true" />
            <span class="absolute left-[0.75em] top-[0.75em] rounded-full bg-[#030712] px-[0.6em] py-[0.15em] text-[0.68em] font-bold text-white">{{ t.guide }}</span>
          </span>
          <span class="flex flex-col gap-[0.6em] p-[0.9em]">
            <span class="text-[1.12em] font-semibold leading-snug [font-family:var(--t-heading)]">{{ g.title }}</span>
            <span v-if="g.includes.length" class="flex flex-wrap gap-[0.35em]">
              <span v-for="x in g.includes" :key="x" class="rounded-full bg-[#EDE7F6] px-[0.65em] py-[0.25em] text-[0.7em] font-semibold text-[#3A2A60]">{{ x }}</span>
            </span>
          </span>
        </button>
      </div>
    </section>

    <!-- Routes -->
    <section v-if="c.routes.length" :ref="setSection('routes')" class="gh-section">
      <div class="gh-head">
        <h2 class="gh-h2">{{ t.routes }}</h2>
        <button type="button" class="gh-more" @click="emit('list', 'ROUTE')">{{ t.allCount(c.routes.length, "f") }}</button>
      </div>
      <button v-for="r in c.routes.slice(0, 3)" :key="r.target.id" type="button" class="gh-card flex items-center gap-[0.75em] p-[0.6em] text-start" @click="emit('open', r.target)">
        <span class="flex h-[4em] w-[4em] flex-none items-center justify-center overflow-hidden rounded-[0.75em] bg-[#E6E1D6]">
          <img v-if="r.image" :src="r.image" alt="" class="h-full w-full object-cover" />
          <RouteIcon v-else class="h-[1.6em] w-[1.6em] text-[#7A7060]" :stroke-width="1.5" aria-hidden="true" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.15em]">
          <strong class="text-[1em] leading-snug">{{ r.title }}</strong>
          <span class="text-[0.78em] text-[#5B5470]">{{ r.line }}</span>
          <span v-if="r.audio" class="flex items-center gap-[0.3em] text-[0.75em] font-bold text-[#4C1D8B]"><Headphones class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.withAudio }}</span>
        </span>
        <ChevronRight class="h-[1.2em] w-[1.2em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </section>

    <!-- Collection -->
    <section v-if="c.exhibits.length" :ref="setSection('objects')" class="gh-section">
      <div class="gh-head">
        <h2 class="gh-h2">{{ t.collection }}</h2>
        <button type="button" class="gh-more" @click="emit('list', 'POI')">{{ t.allCount(c.exhibits.length, "n") }}</button>
      </div>
      <div class="gh-rail">
        <button v-for="e in c.exhibits.slice(0, 8)" :key="e.target.id" type="button" class="gh-card flex w-[10.6em] flex-none flex-col overflow-hidden text-start" @click="emit('open', e.target)">
          <span class="relative block h-[9.4em] bg-[#E6E1D6]">
            <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
            <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[1.8em] w-[1.8em] -translate-x-1/2 -translate-y-1/2 text-[#7A7060]" :stroke-width="1.5" aria-hidden="true" />
          </span>
          <span class="flex flex-col gap-[0.2em] p-[0.8em]">
            <strong class="text-[0.9em] leading-snug">{{ e.title }}</strong>
            <span v-if="e.line" class="text-[0.75em] text-[#5B5470]">{{ e.line }}</span>
          </span>
        </button>
      </div>
    </section>

    <!-- Events -->
    <section v-if="c.events.length" :ref="setSection('events')" class="gh-section">
      <div class="gh-head">
        <h2 class="gh-h2">{{ t.events }}</h2>
        <button type="button" class="gh-more" @click="emit('list', 'EVENT')">{{ t.allCount(c.events.length, "f") }}</button>
      </div>
      <button v-for="e in c.events.slice(0, 3)" :key="e.target.id" type="button" class="gh-card flex items-center gap-[0.9em] p-[0.75em] text-start" @click="emit('open', e.target)">
        <span class="flex h-[4.4em] w-[4.4em] flex-none flex-col items-center justify-center rounded-[0.75em] bg-[#EDE7F6] text-[#4C1D8B]">
          <strong class="text-[1.15em] leading-none">{{ e.day }}</strong>
          <span class="mt-[0.2em] text-[0.68em] font-bold">{{ e.month }}</span>
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.15em]">
          <strong class="text-[1em] leading-snug">{{ e.title }}</strong>
          <span class="truncate text-[0.78em] text-[#5B5470]">{{ e.line }}</span>
        </span>
        <ChevronRight class="h-[1.2em] w-[1.2em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </section>
  </article>
</template>

<style scoped>
.gh-home {
  background: #f7f4fb;
  color: #030712;
}
.gh-card {
  border-radius: 1em;
  border: 1px solid #e7e2ef;
  background: #fff;
}
.gh-section {
  display: flex;
  flex-direction: column;
  gap: 0.75em;
  scroll-margin-top: 1em;
  padding: 1.75em 1em 0;
}
.gh-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75em;
}
.gh-h2 {
  font-family: var(--t-heading);
  font-size: 1.25em;
  font-weight: 600;
}
.gh-more {
  font-size: 0.88em;
  font-weight: 600;
  color: #4c1d8b;
}
.gh-rail {
  display: flex;
  gap: 0.6em;
  overflow-x: auto;
  scrollbar-width: none;
  margin-inline: -1em;
  padding-inline: 1em;
}
.gh-missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
</style>
