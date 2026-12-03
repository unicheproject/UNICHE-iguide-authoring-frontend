<script setup lang="ts">
/*
 * "Preview" of a Resource editor (`12` §3): the Resource drawn in a visitor shell on a Mobile, Web, or Kiosk
 * screen, in the editor's "Preview in app" pop-up card (D-056, D-059): a header with the surface switch and Close, the
 * screen on a grey stage, and a note on what is shown. A stand-in until the web runtime can be embedded (DECISIONS.md D-014): it
 * draws the editor's live form, unsaved changes included, in the Project's theme and app shell
 * (`workspace/projectTheme.ts`), the CMS default before the Project is initialized. References and stops open the item's
 * own screen inside the card, built from the saved content (drafts included) as Visitor app → Preview builds it, with
 * Back to return (D-082).
 */
import { X } from "lucide-vue-next";
import { computed, nextTick, onMounted, ref, watch } from "vue";
import DeviceFrame from "@/components/preview/DeviceFrame.vue";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import { previewStrings } from "@/components/preview/strings";
import { SURFACES, type Surface } from "@/components/preview/surfaces";
import { ApiError } from "@/platform/api";
import { useCurrentProject } from "@/workspace/currentProject";
import type { PreviewModel, PreviewTarget } from "@/workspace/preview";
import { loadPreviewData, visibleData, type PreviewData } from "@/workspace/previewData";
import { mapBlock, modelFor } from "@/workspace/previewModels";
import { themeStyle, useProjectTheme } from "@/workspace/projectTheme";

const props = defineProps<{ model: PreviewModel; dirty: boolean }>();
const emit = defineEmits<{ close: [] }>();

const surface = ref<Surface>("MOBILE");
const project = useCurrentProject();
const theme = useProjectTheme(computed(() => project.value.id));
const t = computed(() => previewStrings(props.model.language?.languageCode));
const mobile = computed(() => surface.value === "MOBILE");
const logo = computed(() => (mobile.value ? theme.value.compactLogoUrl : theme.value.logoUrl));
const menu = computed(() => [t.value.home, t.value.places, t.value.pois, t.value.routes, t.value.guides, t.value.events]);
const languageName = computed(() => props.model.language?.displayName ?? "this language");
const dir = computed(() => (props.model.language?.direction === "RTL" ? "rtl" : "ltr"));
// Labelled with the surface and language it renders (`14` §4, DECISIONS.md D-042).
const label = computed(() => `Preview: ${SURFACES[surface.value].label}, ${props.model.language?.displayName ?? "no language"}`);
const uid = Math.random().toString(36).slice(2, 9);
const panelId = `preview-panel-${uid}`;
const tabId = (key: Surface) => `preview-tab-${key}-${uid}`;
const KEYS = ["MOBILE", "WEB", "KIOSK"] as const;

/** Arrow keys, Home, and End move between the surface tabs (WAI-ARIA tabs pattern). */
function onTabKey(event: KeyboardEvent) {
  const at = KEYS.indexOf(surface.value);
  const next =
    event.key === "ArrowRight" ? KEYS[(at + 1) % KEYS.length]
    : event.key === "ArrowLeft" ? KEYS[(at + KEYS.length - 1) % KEYS.length]
    : event.key === "Home" ? KEYS[0]
    : event.key === "End" ? KEYS[KEYS.length - 1]
    : null;
  if (!next) return;
  event.preventDefault();
  surface.value = next;
  void nextTick(() => document.getElementById(tabId(next))?.focus());
}

// Following references (D-082) ---------------------------------------------------------------------------------------
// The first screen is the editor's live form; each opened item is built from the saved content, loaded once, when the
// author first follows a link.

const opened = ref<PreviewTarget[]>([]);
const data = ref<PreviewData | null>(null);
const opening = ref(false);
const openError = ref<string | null>(null);

function previewContext(all: PreviewData) {
  return { data: all, language: props.model.language?.languageCode ?? null, defaultLanguage: all.languages.find((l) => l.isDefault)?.languageCode ?? null };
}

/**
 * The editor's own screen, with each map it shows completed from the saved content: the editor knows the pins, the
 * saved content adds the names, Categories and routes the visitor map lists (D-086).
 */
function withMapLists(model: PreviewModel): PreviewModel {
  if (!data.value) return model;
  const all = visibleData(data.value, "WORKING");
  const ctx = previewContext(all);
  return {
    ...model,
    blocks: model.blocks.map((b) => {
      if (b.type !== "map" || b.items || !b.mapId) return b;
      const map = all.maps.find((m) => m.id === b.mapId);
      if (!map) return b;
      const full = mapBlock(ctx, map);
      return full.type === "map" ? { ...b, items: full.items, filterEnabled: full.filterEnabled, categories: full.categories, name: full.name } : b;
    }),
  };
}

const current = computed<PreviewModel | null>(() => {
  const target = opened.value[opened.value.length - 1];
  if (!target) return withMapLists(props.model);
  if (!data.value) return null;
  return modelFor(previewContext(visibleData(data.value, "WORKING")), target);
});

/** Loads the saved content once; false when it could not be loaded. */
async function ensureData(): Promise<boolean> {
  if (data.value) return true;
  opening.value = true;
  try {
    data.value = await loadPreviewData(project.value.id);
    return true;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    openError.value = e.platformUnavailable ? "The UNICHE platform is not reachable." : e.message;
    return false;
  } finally {
    opening.value = false;
  }
}

// A map on the first screen lists its points of interest and routes, which come from the saved content.
watch(
  () => props.model.blocks.some((b) => b.type === "map" && !b.items && !!b.mapId),
  (needs) => {
    if (needs && !data.value) void ensureData().then(() => (openError.value = null));
  },
  { immediate: true },
);

async function open(target: PreviewTarget) {
  openError.value = null;
  if (!(await ensureData())) return;
  opened.value = [...opened.value, target];
  // A newly opened screen starts at its top, as in an app (the screen scrolls inside the frame, D-112).
  void nextTick(() => {
    screenEl.value?.scrollTo({ top: 0 });
    screenEl.value?.scrollIntoView({ block: "nearest" });
  });
}

function back() {
  openError.value = null;
  opened.value = opened.value.slice(0, -1);
}

/** Whether the screen marks any text as missing, so the note names the outline only when it explains something. */
const screenEl = ref<HTMLElement | null>(null);
const hasMissing = ref(false);
function measure() {
  hasMissing.value = !!screenEl.value?.querySelector(".missing");
}
onMounted(measure);
watch([() => props.model, surface, current], () => void nextTick(measure), { deep: true });
</script>
<template>
  <!-- Fills the pop-up's height: header and note keep their size, the screen takes the rest, so the whole first
       screen shows on any window (D-121). -->
  <section :aria-label="label" class="flex h-full min-h-0 flex-col">
    <div class="z-10 flex flex-none items-center gap-2 border-b bg-white px-3.5 py-2.5">
      <span class="min-w-0 flex-1 truncate text-xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">In the app</span>
      <div class="flex flex-none overflow-hidden rounded-full border" role="tablist" aria-label="Surface" @keydown="onTabKey">
        <button
          v-for="key in KEYS"
          :id="tabId(key)"
          :key="key"
          type="button"
          role="tab"
          :aria-selected="surface === key"
          :aria-controls="panelId"
          :tabindex="surface === key ? 0 : -1"
          class="min-h-7 px-3 text-xs font-extrabold uppercase tracking-[0.07em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px]"
          :class="surface === key ? 'bg-primary text-primary-foreground focus-visible:outline-white' : 'bg-white text-muted-foreground hover:text-primary focus-visible:outline-primary'"
          @click="surface = key"
        >
          {{ SURFACES[key].label }}
        </button>
      </div>
      <button
        type="button"
        class="-mr-1 grid h-8 w-8 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
        aria-label="Close preview"
        @click="emit('close')"
      >
        <X class="h-4 w-4" aria-hidden="true" />
      </button>
    </div>

    <!-- `isolate`: the map's own controls (z-index 1000) stay under the sticky header. -->
    <div class="isolate flex min-h-0 flex-1 flex-col bg-muted p-3 sm:p-4">
      <DeviceFrame
        :id="panelId"
        :surface="surface"
        :dir="dir"
        :lang="model.language?.languageCode"
        role="tabpanel"
        :aria-labelledby="tabId(surface)"
        tabindex="0"
        card
        class="rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        :style="themeStyle(theme)"
      >
        <header class="flex items-center gap-[0.75em] bg-[var(--t-primary)] px-[1.2em] py-[0.9em] text-[var(--t-on-primary)]">
          <button
            v-if="opened.length"
            type="button"
            class="-m-[0.3em] rounded p-[0.3em] text-[1.2em] leading-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
            :aria-label="t.back"
            @click="back"
          >
            <span class="inline-block rtl:-scale-x-100" aria-hidden="true">←</span>
          </button>
          <span v-else class="inline-block text-[1.2em] opacity-40 rtl:-scale-x-100" aria-hidden="true">←</span>
          <span v-if="mobile && theme.shell.mobileMenu === 'BURGER'" class="text-[1.2em]" aria-hidden="true">☰</span>
          <img v-if="logo" :src="logo" alt="" class="h-[1.6em] w-auto flex-none object-contain" />
          <span class="min-w-0 truncate text-[1.1em] font-bold [font-family:var(--t-heading)]" aria-hidden="true">{{ project.name }}</span>
          <span
            v-if="theme.shell.search === 'HEADER'"
            aria-hidden="true"
            class="ml-auto flex-none rounded-full border border-current px-[0.8em] py-[0.15em] text-[0.7em] font-bold uppercase tracking-[0.06em]"
          >
            {{ t.search }}
          </span>
          <span
            v-if="theme.shell.languageSwitcher === 'HEADER'"
            aria-hidden="true"
            class="flex-none rounded-full border border-current px-[0.6em] py-[0.1em] text-[0.7em] font-bold uppercase"
            :class="{ 'ml-auto': theme.shell.search !== 'HEADER' }"
          >
            {{ model.language?.languageCode ?? "—" }} ▾
          </span>
        </header>
        <!-- The screen scrolls inside the frame; header, footer and bottom bar stay put (D-112). -->
        <div ref="screenEl" class="min-h-0 flex-1 overflow-y-auto" :aria-busy="opening ? 'true' : undefined">
          <p v-if="openError" role="alert" class="m-[1em] text-[0.85em] text-[#b91c1c]">
            The item could not be opened. {{ openError }}
          </p>
          <ResourceContent v-if="current" :model="current" :wide="surface !== 'MOBILE'" navigable @open="open" />
          <p v-else class="m-[1.2em] text-[0.9em] text-[var(--t-muted)]">
            This item is not in the app: it is archived or no longer exists.
          </p>
        </div>
        <div
          v-if="theme.shell.languageSwitcher === 'FOOTER'"
          class="flex justify-center border-t border-[var(--t-border)] py-[0.5em] text-[0.75em] font-bold uppercase text-[var(--t-muted)]"
          aria-hidden="true"
        >
          {{ t.language }}: {{ model.language?.languageCode ?? "—" }} ▾
        </div>
        <nav
          v-if="mobile && theme.shell.mobileMenu === 'BOTTOM_BAR'"
          class="flex bg-[var(--t-primary)] text-[0.62em] font-semibold text-[var(--t-on-primary)]"
          aria-hidden="true"
        >
          <span v-for="item in menu" :key="item" class="min-w-0 flex-1 truncate px-[0.3em] py-[1em] text-center">{{ item }}</span>
        </nav>
      </DeviceFrame>
    </div>

    <!-- One line under the screen; the rest of the note opens on demand, so the screen keeps the height. -->
    <details class="flex-none border-t px-3.5 py-2 text-xs leading-[1.5] text-muted-foreground">
      <summary class="cursor-pointer select-none">
        <template v-if="opened.length">Shows a linked item as saved, drafts included.</template>
        <strong v-else-if="dirty" class="font-semibold text-[#855400]">Shows unsaved changes.</strong>
        <template v-else>Shows the form as it stands.</template>
        {{ model.language?.displayName ?? "No language" }}.
        <span class="text-primary underline-offset-2 hover:underline">About this preview</span>
      </summary>
      <p class="mt-1">
        <template v-if="opened.length">Back returns to this form.</template>
        <template v-else>References and stops open their own screen.</template>
        The language follows the editor's language tab.
        <template v-if="hasMissing">Red dashed outlines mark texts missing in {{ languageName }}.</template>
        An approximation {{ theme.styleName ? `in the Project's theme (${theme.styleName})` : "in the default theme" }}:
        the visitor app itself is not available yet.
      </p>
    </details>
  </section>
</template>
