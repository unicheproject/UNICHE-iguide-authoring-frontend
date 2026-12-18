<script setup lang="ts">
/*
 * The kiosk of the "Several sites in one app" styles (owner design, DECISIONS.md D-141): a portrait screen with its own
 * header (title, the Project's languages as pills) and footer ("Home", a hint, and the screen's own button), and a
 * stack of screens: the place chooser, a place's page, its map, and the pages of what it holds. It replaces the
 * stand-in app's shell on a kiosk with these styles; every label follows the previewed language (strings.ts).
 */
import { computed, ref, watch } from "vue";
import { ChevronLeft, House } from "lucide-vue-next";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";
import { modelFor, titleOf, type PreviewContext } from "@/workspace/previewModels";
import { siblingsOf } from "../content";
import { previewStrings } from "@/components/preview/strings";
import KioskChooser from "./KioskChooser.vue";
import KioskDetail from "./KioskDetail.vue";
import KioskMap from "./KioskMap.vue";
import KioskRegion from "./KioskRegion.vue";

const props = defineProps<{
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  timeZone?: string | null;
  appName: string;
  /** The screen an editor opens on, with its live form; the place chooser otherwise. */
  start?: PreviewModel | null;
}>();
const emit = defineEmits<{ language: [code: string] }>();

const t = computed(() => previewStrings(props.language));
const ctx = computed<PreviewContext>(() => ({
  data: props.data,
  language: props.language,
  defaultLanguage: props.defaultLanguage,
  timeZone: props.timeZone,
}));

type Screen =
  | { kind: "chooser"; besidePlaceId?: string }
  | { kind: "region"; placeId: string; live?: boolean }
  | { kind: "map"; placeId: string }
  | { kind: "detail"; target?: PreviewTarget; live?: boolean };

const first = computed<Screen>(() => {
  const s = props.start;
  if (s?.placeId) return { kind: "region", placeId: s.placeId, live: true };
  if (s) return { kind: "detail", live: true };
  return { kind: "chooser" };
});
const stack = ref<Screen[]>([first.value]);
watch(first, (f) => (stack.value = [f]));
const screen = computed(() => stack.value[stack.value.length - 1]);
const go = (next: Screen) => (stack.value = [...stack.value, next]);
const back = () => stack.value.length > 1 && (stack.value = stack.value.slice(0, -1));
const home = () => (stack.value = [first.value]);

/** The model of a page: the editor's live form for the screen it opened on, else the saved content. */
const modelOf = (s: Screen): PreviewModel | null => {
  if (s.kind === "region") return s.live && props.start ? props.start : modelFor(ctx.value, { type: "PLACE", id: s.placeId });
  if (s.kind === "detail") return s.live ? (props.start ?? null) : s.target ? modelFor(ctx.value, s.target) : null;
  return null;
};
/** Opening a place goes to its page; anything else to its own page. */
function open(target: PreviewTarget) {
  go(target.type === "PLACE" ? { kind: "region", placeId: target.id } : { kind: "detail", target });
}

const title = computed(() => {
  const s = screen.value;
  if (s.kind === "map") return t.value.mapOf(titleOf(ctx.value, { type: "PLACE", id: s.placeId }));
  return props.appName;
});

const mapRef = ref<InstanceType<typeof KioskMap> | null>(null);
const siblings = computed(() => (screen.value.kind === "region" ? siblingsOf(props.data, screen.value.placeId) : []));
const hint = computed(() => {
  if (screen.value.kind !== "map") return t.value.tapCard;
  return mapRef.value?.selected ? t.value.tapAgain : t.value.tapResult;
});
const languages = computed(() => props.data.languages);
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-[var(--t-bg)] text-[var(--t-text)] [font-family:var(--t-body)]">
    <header class="flex flex-none items-center gap-[0.8em] bg-[var(--t-primary)] px-[1.2em] py-[0.75em] text-[var(--t-on-primary)]">
      <button
        v-if="stack.length > 1"
        type="button"
        class="flex h-[1.9em] w-[1.9em] flex-none items-center justify-center rounded-full bg-white/15"
        :aria-label="t.back"
        @click="back"
      >
        <ChevronLeft class="h-[1.1em] w-[1.1em] rtl:-scale-x-100" aria-hidden="true" />
      </button>
      <h1 class="min-w-0 flex-1 truncate text-[1.15em] font-bold [font-family:var(--t-heading)]">{{ title }}</h1>
      <div class="flex flex-none gap-[0.4em]" role="group" :aria-label="t.language">
        <button
          v-for="l in languages"
          :key="l.languageCode"
          type="button"
          class="rounded-full border border-white/80 px-[0.9em] py-[0.3em] text-[0.62em] font-bold"
          :class="l.languageCode === language ? 'bg-white text-[var(--t-primary)]' : 'text-[var(--t-on-primary)]'"
          :aria-pressed="l.languageCode === language"
          :lang="l.languageCode"
          @click="emit('language', l.languageCode)"
        >
          {{ l.displayName }}
        </button>
      </div>
    </header>

    <main class="min-h-0 flex-1 overflow-hidden">
      <KioskChooser
        v-if="screen.kind === 'chooser'"
        :beside-place-id="screen.besidePlaceId"
        :app-name="appName"
        :ctx="ctx"
        @open="open"
      />
      <KioskRegion
        v-else-if="screen.kind === 'region' && modelOf(screen)"
        :key="screen.placeId"
        :model="modelOf(screen)!"
        :place-id="screen.placeId"
        :ctx="ctx"
        @open="open"
        @map="go({ kind: 'map', placeId: screen.placeId })"
      />
      <KioskMap v-else-if="screen.kind === 'map'" ref="mapRef" :key="screen.placeId" :place-id="screen.placeId" :ctx="ctx" @open="open" />
      <KioskDetail
        v-else-if="screen.kind === 'detail' && modelOf(screen)"
        :key="screen.target ? `${screen.target.type}:${screen.target.id}` : 'start'"
        :model="modelOf(screen)!"
        :ctx="ctx"
        @open="open"
      />
      <p v-else class="p-[2em] text-[var(--t-muted)]">{{ t.nothingHere }}</p>
    </main>

    <footer class="flex flex-none items-center gap-[0.9em] border-t border-[var(--t-border)] bg-[var(--t-bg)] px-[1.2em] py-[0.8em]">
      <button
        type="button"
        class="flex flex-none items-center gap-[0.45em] rounded-[calc(var(--t-radius)*0.8)] bg-[var(--t-primary)] px-[1em] py-[0.55em] text-[0.7em] font-bold text-[var(--t-on-primary)]"
        @click="home"
      >
        <House class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ t.kioskHome }}
      </button>
      <p class="min-w-0 flex-1 truncate text-[0.6em] text-[var(--t-muted)]" aria-live="polite">{{ hint }}</p>
      <button
        v-if="screen.kind === 'region' && siblings.length > 1"
        type="button"
        class="kiosk-outline"
        @click="go({ kind: 'chooser', besidePlaceId: screen.placeId })"
      >
        <ChevronLeft class="h-[1em] w-[1em] rtl:-scale-x-100" aria-hidden="true" />{{ t.otherAreas }}
      </button>
      <button v-else-if="screen.kind === 'map'" type="button" class="kiosk-outline" @click="mapRef?.clear()">{{ t.clear }}</button>
      <button v-else-if="stack.length > 1" type="button" class="kiosk-outline" @click="back">
        <ChevronLeft class="h-[1em] w-[1em] rtl:-scale-x-100" aria-hidden="true" />{{ t.back }}
      </button>
    </footer>
  </div>
</template>

<style scoped>
.kiosk-outline {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.35em;
  border: 1px solid var(--t-border);
  border-radius: calc(var(--t-radius) * 0.8);
  background: var(--t-surface, var(--t-bg));
  padding: 0.55em 1em;
  font-size: 0.7em;
  font-weight: 700;
}
</style>
