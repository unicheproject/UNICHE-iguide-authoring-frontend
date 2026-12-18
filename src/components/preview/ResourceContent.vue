<script setup lang="ts">
/**
 * The detail screen of one Resource in the stand-in visitor app (DECISIONS.md D-014): hero, title, and the
 * model's blocks in order, in the Project's theme (`workspace/projectTheme.ts`). Texts missing in the previewed
 * language are outlined in red. List items with a
 * target emit `open`, so the preview app can navigate.
 */
import { computed, ref, watch, type Component } from "vue";
import { ArrowRight, Building2, Clock, Footprints, Gauge, MapPin, Mountain, Repeat, Spline } from "lucide-vue-next";
import type { CanvasMarker } from "@/components/map/GeoMapCanvas.vue";
import VisitorMap, { type VisitorMapItem } from "@/components/map/VisitorMap.vue";
import type { FactIcon, PreviewModel, PreviewTarget, PreviewText } from "@/workspace/preview";
import RouteStops from "./RouteStops.vue";
import { previewStrings } from "./strings";

const props = defineProps<{
  model: PreviewModel;
  wide: boolean;
  navigable?: boolean;
  /** Only the blocks, without the title or the page's padding: part of a theme's own page (D-148). */
  bare?: boolean;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget] }>();

const languageName = computed(() => props.model.language?.displayName ?? "this language");
/** Visitor-facing words in the previewed language; the "Missing in" notes are for the author and stay in English. */
const t = computed(() => previewStrings(props.model.language?.languageCode));
const missingNote = (value: PreviewText) =>
  value?.missing ? `Missing in ${languageName.value}${props.model.fallbackName ? `; shows ${props.model.fallbackName}` : ""}` : "";
const hero = computed(() => props.model.blocks.find((b) => b.type === "hero"));

// The route screen (D-101): the hero runs edge to edge on a phone with the page as a sheet over its foot, "Start the
// route" stays at the bottom, and the walk through the stops replaces the page while it lasts.
const route = computed(() => props.model.blocks.find((b) => b.type === "route"));
const heroBleed = computed(() => !!route.value && !!hero.value && !props.wide);
const walking = ref<number | null>(null);
watch(() => [props.model.kindLabel, props.model.title?.text], () => (walking.value = null));
const FACT_ICONS: Record<FactIcon, Component> = {
  outdoor: Mountain,
  indoor: Building2,
  distance: Spline,
  stops: MapPin,
  duration: Clock,
  difficulty: Gauge,
  mode: Footprints,
  loop: Repeat,
};
const padding = computed(() =>
  props.bare ? "" : props.wide ? "mx-auto w-full max-w-[48em] px-[calc(2em*var(--t-space))] py-[calc(1.6em*var(--t-space))]" : "p-[calc(1.1em*var(--t-space))]",
);

/** Where only the pins are known (the Place editor), each pin becomes a list item of its kind. */
function itemsFromMarkers(markers: CanvasMarker[]): VisitorMapItem[] {
  return markers.map((m) => {
    const place = m.key.startsWith("PLACE:");
    return {
      key: m.key,
      kind: place ? "place" : "poi",
      title: m.title,
      subtitle: place ? "Place" : "Point of interest",
      typeLabel: place ? "Place" : "Point of interest",
      lat: m.lat,
      lng: m.lng,
    };
  });
}

/** "View details" opens the item's page in the preview, as a reference does (D-082). */
function openItem(item: VisitorMapItem) {
  const [type, id] = item.key.split(":");
  if (props.navigable && (type === "POI" || type === "PLACE" || type === "ROUTE")) emit("open", { type, id });
}
</script>

<template>
  <div v-if="route && route.type === 'route' && walking !== null" :class="padding" class="flex min-h-full flex-col">
    <RouteStops
      v-model:walking="walking"
      :stops="route.stops"
      :loop="route.loop"
      :indoor="route.indoor"
      :wide="wide"
      :navigable="!!navigable"
      :language-code="model.language?.languageCode ?? null"
      :missing-note="missingNote({ text: '', missing: true })"
      @open="emit('open', $event)"
    />
  </div>
  <template v-else>
  <img
    v-if="heroBleed && hero && hero.type === 'hero'"
    :src="hero.image.url"
    alt=""
    class="block h-[13em] w-full object-cover"
  />
  <div
    :class="[padding, heroBleed ? 'relative -mt-[1.4em] rounded-t-[1.4em] bg-[var(--t-bg)]' : '']"
    class="flex flex-col gap-[calc(1em*var(--t-space))]"
  >
    <img
      v-if="!heroBleed && hero && hero.type === 'hero'"
      :src="hero.image.url"
      alt=""
      class="w-full rounded-[var(--t-radius)] object-cover"
      :class="wide ? 'max-h-[26em]' : 'max-h-[15em]'"
    />

    <div v-if="!bare">
      <h1 v-if="model.title" class="text-[1.7em] font-extrabold leading-tight [font-family:var(--t-heading)]" :class="{ missing: model.title.missing }">
        {{ model.title.text }}
      </h1>
      <h1 v-else class="missing text-[1.7em] font-extrabold leading-tight text-[#b91c1c]">No title</h1>
      <span v-if="model.title?.missing" class="missing-label">{{ missingNote(model.title) }}</span>
    </div>

    <template v-for="(block, i) in model.blocks" :key="i">
      <div v-if="block.type === 'text'">
        <h2 v-if="block.heading" class="mb-[0.3em] text-[0.8em] font-extrabold uppercase tracking-[0.08em] text-[var(--t-accent)]">
          {{ block.heading }}
        </h2>
        <p class="whitespace-pre-line leading-relaxed" :class="{ missing: block.value?.missing, 'text-[1.1em]': block.label === 'Summary' }">
          {{ block.value?.text }}
        </p>
        <span v-if="block.value?.missing" class="missing-label">{{ block.label }} · {{ missingNote(block.value) }}</span>
      </div>

      <dl v-else-if="block.type === 'facts' && block.items.length" class="flex flex-wrap gap-[0.5em]">
        <div
          v-for="f in block.items"
          :key="f.label + f.value"
          class="inline-flex items-center gap-[0.35em] rounded-full bg-[var(--t-tint)] px-[0.8em] py-[0.3em] text-[0.8em]"
        >
          <component :is="FACT_ICONS[f.icon]" v-if="f.icon" class="h-[1em] w-[1em] text-[var(--t-accent)]" aria-hidden="true" />
          <dt v-if="f.label" class="inline font-semibold text-[var(--t-accent)]">{{ f.label }}&nbsp;</dt>
          <dd class="inline">{{ f.value }}</dd>
        </div>
      </dl>

      <div v-else-if="block.type === 'list' && block.items.length">
        <h2 class="mb-[0.4em] text-[0.8em] font-extrabold uppercase tracking-[0.08em] text-[var(--t-accent)]">{{ block.heading }}</h2>
        <ol class="flex flex-col gap-[0.4em]">
          <li v-for="(item, n) in block.items" :key="n">
            <component
              :is="navigable && item.target ? 'button' : 'div'"
              :type="navigable && item.target ? 'button' : undefined"
              class="flex w-full gap-[0.7em] rounded-[var(--t-radius)] border border-[var(--t-border)] px-[0.8em] py-[0.6em] text-start"
              :class="[{ 'opacity-50': item.muted }, navigable && item.target ? 'hover:border-[var(--t-primary)]' : '']"
              @click="navigable && item.target && emit('open', item.target)"
            >
              <span class="font-bold text-[var(--t-accent)]">{{ n + 1 }}</span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold">{{ item.title }}</span>
                <span v-if="item.subtitle" class="block text-[0.85em] text-[var(--t-muted)]">{{ item.subtitle }}</span>
              </span>
              <span v-if="navigable && item.target" class="text-[var(--t-accent)]" aria-hidden="true">›</span>
            </component>
          </li>
        </ol>
      </div>

      <div v-else-if="block.type === 'story'" class="flex flex-col gap-[0.8em]" :class="{ missing: block.missing }">
        <span v-if="block.missing" class="missing-label">Story · Missing in {{ languageName }}{{ model.fallbackName ? `; shows ${model.fallbackName}` : "" }}</span>
        <template v-for="(node, n) in block.nodes" :key="n">
          <h3 v-if="node.type === 'heading' && node.level === 3" class="text-[1.05em] font-bold">{{ node.text }}</h3>
          <h2 v-else-if="node.type === 'heading'" class="text-[1.2em] font-bold">{{ node.text }}</h2>
          <p v-else-if="node.type === 'paragraph'" class="whitespace-pre-line leading-relaxed">{{ node.text }}</p>
          <img v-else-if="node.image" :src="node.image.url" :alt="node.image.alt" class="w-full rounded-[var(--t-radius)]" />
          <div v-else class="missing rounded-[var(--t-radius)] p-[1em] text-[0.8em] text-[#b91c1c]">Unavailable image</div>
        </template>
      </div>

      <div v-else-if="block.type === 'reference'">
        <component
          :is="navigable && block.item.target ? 'button' : 'div'"
          :type="navigable && block.item.target ? 'button' : undefined"
          class="flex w-full gap-[0.7em] rounded-[var(--t-radius)] border border-[var(--t-border)] px-[0.8em] py-[0.6em] text-start"
          :class="[{ 'opacity-50': block.item.muted }, navigable && block.item.target ? 'hover:border-[var(--t-primary)]' : '']"
          @click="navigable && block.item.target && emit('open', block.item.target)"
        >
          <span class="min-w-0 flex-1">
            <span class="block font-semibold">{{ block.item.title }}</span>
            <span v-if="block.item.subtitle" class="block text-[0.85em] text-[var(--t-muted)]" :class="{ missing: block.captionMissing }">{{ block.item.subtitle }}</span>
          </span>
          <span v-if="navigable && block.item.target" class="text-[var(--t-accent)]" aria-hidden="true">›</span>
        </component>
        <span v-if="block.captionMissing" class="missing-label">Caption · Missing in {{ languageName }}{{ model.fallbackName ? `; shows ${model.fallbackName}` : "" }}</span>
      </div>

      <div v-else-if="block.type === 'gallery'" class="grid gap-[0.4em]" :class="wide ? 'grid-cols-4' : 'grid-cols-3'">
        <img v-for="(img, n) in block.images" :key="n" :src="img.url" :alt="img.alt" class="aspect-square w-full rounded-[calc(var(--t-radius)*0.7)] object-cover" />
      </div>

      <div v-else-if="block.type === 'audio' || block.type === 'video'">
        <h2 class="mb-[0.3em] text-[0.8em] font-extrabold uppercase tracking-[0.08em] text-[var(--t-accent)]">{{ block.heading }}</h2>
        <div class="flex items-center gap-[0.6em] rounded-[var(--t-radius)] bg-[var(--t-tint)] px-[0.8em] py-[0.6em] text-[0.9em]">
          <span class="text-[var(--t-accent)]">▶</span> {{ block.type === "audio" ? t.play : t.playVideo }}
        </div>
      </div>

      <div v-else-if="block.type === 'link'">
        <span class="inline-block rounded-[var(--t-radius)] bg-[var(--t-primary)] px-[1.1em] py-[0.5em] text-[0.85em] font-bold uppercase tracking-[0.06em] text-[var(--t-on-primary)]">
          {{ block.label }}
        </span>
      </div>

      <RouteStops
        v-else-if="block.type === 'route' && block.stops.length"
        v-model:walking="walking"
        :stops="block.stops"
        :loop="block.loop"
        :indoor="block.indoor"
        :wide="wide"
        :navigable="!!navigable"
        :language-code="model.language?.languageCode ?? null"
        :missing-note="missingNote({ text: '', missing: true })"
        @open="emit('open', $event)"
      />

      <VisitorMap
        v-else-if="block.type === 'map'"
        :name="block.name ?? model.title?.text ?? 'Map'"
        :items="block.items ?? itemsFromMarkers(block.markers)"
        :view="block.view"
        :bounds="block.bounds"
        :filter-enabled="block.filterEnabled ?? false"
        :categories="block.categories ?? []"
        fit-to-bounds
        :stacked="!wide"
        :map-height="wide ? '26em' : '24em'"
        colour="var(--t-primary)"
        :details="!!navigable"
        @details="openItem"
      />
    </template>

    <div
      v-if="route && route.type === 'route' && route.stops.length"
      class="sticky bottom-0 z-[2] -mb-[0.4em] bg-[linear-gradient(to_top,var(--t-bg)_70%,transparent)] pb-[0.4em] pt-[1em]"
    >
      <button
        type="button"
        class="flex w-full items-center justify-center gap-[0.5em] rounded-[calc(var(--t-radius)*0.8)] bg-[var(--t-primary)] px-[1em] py-[0.85em] font-bold text-[var(--t-on-primary)] shadow-[0_4px_14px_rgba(0,0,0,0.15)]"
        @click="walking = 0"
      >
        {{ t.startRoute }}<ArrowRight class="h-[1.05em] w-[1.05em]" aria-hidden="true" />
      </button>
    </div>
  </div>
  </template>
</template>

<style scoped>
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
.missing-label {
  display: inline-block;
  margin-top: 0.3em;
  font-size: 0.7em;
  font-weight: 700;
  color: #b91c1c;
}
</style>
