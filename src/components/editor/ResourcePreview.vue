<script setup lang="ts">
/*
 * "Preview" of a Resource editor (`12` §3): the Resource drawn in the visitor app on a Mobile, Web, or Kiosk screen, in
 * the editor's "Preview in app" pop-up card (D-056, D-059): a header with the surface switch and Close, the screen on a
 * grey stage, and a note on what is shown. A stand-in until the web runtime can be embedded (DECISIONS.md D-014).
 * Since D-130 the screen is the whole stand-in app of Visitor app → Preview (`PreviewApp`) opened on the editor's live
 * form, unsaved changes included: the Project's main menu and footer links (`03` §13), search and the language
 * switcher where App settings put them, in the Project's theme. The menus, links and references open the saved
 * content, drafts included; Back returns to the form.
 */
import { X } from "lucide-vue-next";
import { computed, nextTick, onMounted, ref, watch } from "vue";
import DeviceFrame from "@/components/preview/DeviceFrame.vue";
import PreviewApp from "@/components/preview/PreviewApp.vue";
import ResourceContent from "@/components/preview/ResourceContent.vue";
import { SURFACES, type Surface } from "@/components/preview/surfaces";
import { ApiError } from "@/platform/api";
import { listNavigations, type Navigation } from "@/platform/navigation";
import { useCurrentProject } from "@/workspace/currentProject";
import { previewMenu } from "@/workspace/navigationMenu";
import type { PreviewModel } from "@/workspace/preview";
import { loadPreviewData, visibleData, type PreviewData } from "@/workspace/previewData";
import { mapBlock } from "@/workspace/previewModels";
import { themeStyle, useProjectTheme } from "@/workspace/projectTheme";

const props = defineProps<{ model: PreviewModel; dirty: boolean }>();
const emit = defineEmits<{ close: [] }>();

const surface = ref<Surface>("MOBILE");
const project = useCurrentProject();
const theme = useProjectTheme(computed(() => project.value.id));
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

// The app around the form: the saved content (drafts included) and the menus, loaded when the card opens. ----------

const data = ref<PreviewData | null>(null);
const menus = ref<Navigation[]>([]);
const loading = ref(true);
const loadError = ref<string | null>(null);

async function load() {
  loading.value = true;
  loadError.value = null;
  try {
    const [all, navigations] = await Promise.all([
      loadPreviewData(project.value.id),
      listNavigations(project.value.id).catch(() => [] as Navigation[]),
    ]);
    data.value = visibleData(all, "WORKING");
    menus.value = navigations;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e.platformUnavailable ? "The UNICHE platform is not reachable." : e.message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const language = computed(() => props.model.language?.languageCode ?? null);
const defaultLanguage = computed(() => data.value?.languages.find((l) => l.isDefault)?.languageCode ?? null);
const ctx = computed(() => (data.value ? { data: data.value, language: language.value, defaultLanguage: defaultLanguage.value } : null));
const menuOf = (context: "PRIMARY" | "FOOTER") => (ctx.value ? previewMenu(menus.value.find((m) => m.context === context), ctx.value) : []);

/**
 * The editor's own screen, with each map it shows completed from the saved content: the editor knows the pins, the
 * saved content adds the names, Categories and routes the visitor map lists (D-086).
 */
const start = computed<PreviewModel>(() => {
  const c = ctx.value;
  if (!c) return props.model;
  return {
    ...props.model,
    blocks: props.model.blocks.map((b) => {
      if (b.type !== "map" || b.items || !b.mapId) return b;
      const map = c.data.maps.find((m) => m.id === b.mapId);
      if (!map) return b;
      const full = mapBlock(c, map);
      return full.type === "map" ? { ...b, items: full.items, filterEnabled: full.filterEnabled, categories: full.categories, name: full.name } : b;
    }),
  };
});

/** Whether the screen marks any text as missing, so the note names the outline only when it explains something. */
const screenEl = ref<HTMLElement | null>(null);
const hasMissing = ref(false);
function measure() {
  hasMissing.value = !!screenEl.value?.querySelector(".missing");
}
onMounted(measure);
watch([() => props.model, surface, data], () => void nextTick(measure), { deep: true });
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
        <div ref="screenEl" class="flex h-full min-h-0 flex-col" :aria-busy="loading ? 'true' : undefined">
          <PreviewApp
            v-if="data"
            :data="data"
            :language="language"
            :default-language="defaultLanguage"
            :surface="surface"
            :app-name="project.name"
            :theme="theme"
            :menu="menuOf('PRIMARY')"
            :footer="menuOf('FOOTER')"
            :start="start"
          />
          <!-- Until the app around it is loaded, or when it cannot be, the form alone. -->
          <div v-else class="min-h-0 flex-1 overflow-y-auto">
            <p v-if="loadError" role="alert" class="m-[1em] text-[0.85em] text-[#b91c1c]">The rest of the app could not be loaded. {{ loadError }}</p>
            <ResourceContent :model="start" :wide="surface !== 'MOBILE'" />
          </div>
        </div>
      </DeviceFrame>
    </div>

    <!-- One line under the screen; the rest of the note opens on demand, so the screen keeps the height. -->
    <details class="flex-none border-t px-3.5 py-2 text-xs leading-[1.5] text-muted-foreground">
      <summary class="cursor-pointer select-none">
        <strong v-if="dirty" class="font-semibold text-[#855400]">Shows unsaved changes.</strong>
        <template v-else>Shows the form as it stands.</template>
        {{ model.language?.displayName ?? "No language" }}.
        <span class="text-primary underline-offset-2 hover:opacity-75">About this preview</span>
      </summary>
      <p class="mt-1">
        The form opens inside the app, with the main menu and footer links of Navigation. The menus, references and
        stops open the saved content, drafts included; Back returns to the form. The language follows the editor's
        language tab.
        <template v-if="hasMissing">Red dashed outlines mark texts missing in {{ languageName }}.</template>
        An approximation {{ theme.styleName ? `in the Project's theme (${theme.styleName})` : "in the default theme" }}:
        the visitor app itself is not available yet.
      </p>
    </details>
  </section>
</template>
