<script setup lang="ts">
/*
 * The kiosk's start (D-141): the places it opens on, as large cards; from a place's page, the places beside it
 * ("Other areas"), the one just left marked.
 */
import { computed } from "vue";
import { MapPin } from "lucide-vue-next";
import type { PreviewTarget } from "@/workspace/preview";
import { cardImage, summaryOf, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { regionContent, regionsOf, siblingsOf } from "../content";
import { previewStrings } from "@/components/preview/strings";

const props = defineProps<{ besidePlaceId?: string; appName: string; ctx: PreviewContext }>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const t = computed(() => previewStrings(props.ctx.language));
const places = computed(() => (props.besidePlaceId ? siblingsOf(props.ctx.data, props.besidePlaceId) : regionsOf(props.ctx.data)));
const cards = computed(() =>
  places.value.map((p) => {
    const target = { type: "PLACE" as const, id: p.id };
    const c = regionContent(props.ctx.data, p.id);
    return {
      target,
      title: titleOf(props.ctx, target),
      summary: summaryOf(props.ctx, target),
      image: cardImage(props.ctx, target),
      counts: [
        c.pois.length ? t.value.poisN(c.pois.length) : null,
        c.routes.length ? t.value.routesN(c.routes.length) : null,
        c.events.length ? t.value.eventsN(c.events.length) : null,
      ].filter((x): x is string => !!x),
      current: p.id === props.besidePlaceId,
    };
  }),
);
const heroImage = computed(() => cards.value.find((c) => c.image)?.image ?? null);
</script>

<template>
  <div class="h-full overflow-y-auto">
    <section class="relative isolate flex min-h-[11em] flex-col justify-end overflow-hidden bg-[var(--t-primary)] px-[1.2em] pb-[1.1em] pt-[2em] text-white">
      <img v-if="heroImage" :src="heroImage" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.65),rgba(0,0,0,0.15))]" aria-hidden="true"></div>
      <h2 class="text-[2.4em] font-bold leading-none [font-family:var(--t-heading)]">{{ besidePlaceId ? t.otherAreas : appName }}</h2>
      <p class="mt-[0.4em] text-[0.75em]">{{ t.chooseArea }}</p>
    </section>

    <div v-if="cards.length" class="grid grid-cols-2 gap-[0.7em] p-[1.2em]">
      <button
        v-for="c in cards"
        :key="c.target.id"
        type="button"
        class="kiosk-card flex flex-col text-start"
        :class="{ 'ring-[3px] ring-[var(--t-primary)]': c.current }"
        :aria-current="c.current ? 'page' : undefined"
        @click="emit('open', c.target)"
      >
        <span class="flex h-[7em] w-full flex-none items-center justify-center overflow-hidden bg-[var(--t-tint)]">
          <img v-if="c.image" :src="c.image" alt="" class="h-full w-full object-cover" />
          <MapPin v-else class="h-[1.5em] w-[1.5em] text-[var(--t-muted)]" aria-hidden="true" />
        </span>
        <span class="flex flex-col gap-[0.3em] p-[0.8em]">
          <span class="text-[1.1em] font-bold leading-tight [font-family:var(--t-heading)]">{{ c.title }}</span>
          <span v-if="c.summary" class="line-clamp-2 text-[0.62em] text-[var(--t-muted)]">{{ c.summary.text }}</span>
          <span v-if="c.counts.length" class="text-[0.6em] font-semibold text-[var(--t-accent)]">{{ c.counts.join(" · ") }}</span>
        </span>
      </button>
    </div>
    <p v-else class="p-[1.5em] text-[0.8em] text-[var(--t-muted)]">{{ t.nothingHere }}</p>
  </div>
</template>

<style scoped>
.kiosk-card {
  overflow: hidden;
  border-radius: var(--t-radius);
  background: var(--t-surface, var(--t-bg));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
</style>
