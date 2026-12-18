<script setup lang="ts">
/*
 * App settings → Appearance (`12` §3 App settings; `04` §9–11; DECISIONS.md D-126): the style in one line with
 * "Change" opening the presets the Template offers; "Fine-tune this style", closed by default, with the named font
 * pairs, the four colours with live WCAG 2.1 AA contrast (`14` §2), and corners and spacing; the Brand (wordmark and
 * logo from Media); the app shell options, greyed with the reason while their capability or surface is off; and a
 * preview of the stand-in visitor app in the edited theme. One explicit Save sends the whole theme
 * (`PUT /projects/{id}/theme`). Layout and copy follow the prototype (mockup App settings).
 */
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { onBeforeRouteLeave } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import SectionTabs from "@/components/SectionTabs.vue";
import SegmentedChoice from "@/components/SegmentedChoice.vue";
import DeviceFrame from "@/components/preview/DeviceFrame.vue";
import PreviewApp from "@/components/preview/PreviewApp.vue";
import type { Surface } from "@/components/preview/surfaces";
import { cornersLabel, spacingLabel } from "@/components/create-project/styleScales";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/platform/api";
import { listAssets, type Asset } from "@/platform/assets";
import { listNavigations, type Navigation } from "@/platform/navigation";
import { fetchSettings, type ProjectSettings } from "@/platform/settings";
import { fetchSurfaces, type ProjectSurface } from "@/platform/surfaces";
import { contrast, fetchTemplate, inkOn, loadFonts, type ApplicationTemplate, type CornerRadius, type Density, type StylePreset } from "@/platform/templates";
import { fetchProjectTheme, updateProjectTheme, type ProjectTheme, type StyleValues } from "@/platform/theme";
import { askConfirm } from "@/stores/confirm";
import { showToast } from "@/stores/toast";
import { useCurrentProject } from "@/workspace/currentProject";
import { offeredPairs, pairName, type FontPair } from "@/workspace/fontPairs";
import { previewMenu } from "@/workspace/navigationMenu";
import { loadPreviewData, type PreviewData } from "@/workspace/previewData";
import { bodyStack, forgetProjectTheme, headingStack, themeStyle, type PreviewTheme } from "@/workspace/projectTheme";
import { findSection } from "@/workspace/sections";

const section = findSection("app-settings")!;
const project = useCurrentProject();
const projectId = computed(() => project.value.id);

// --- Loading ------------------------------------------------------------------------------------

const template = ref<ApplicationTemplate | null>(null);
const stored = ref<ProjectTheme | null>(null);
const images = ref<Asset[]>([]);
const surfaces = ref<ProjectSurface[]>([]);
const settings = ref<ProjectSettings | null>(null);
const data = ref<PreviewData | null>(null);
const menus = ref<Navigation[]>([]);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
/** The Project has no Template yet: Create a Project has not finished. */
const notInitialized = ref(false);

let controller: AbortController | null = null;
async function load() {
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  loading.value = true;
  loadError.value = null;
  notInitialized.value = false;
  const templateId = project.value.template?.id;
  if (!templateId) {
    notInitialized.value = true;
    loading.value = false;
    return;
  }
  // The preview's content and menus are a bonus: without them the shell still shows.
  const optional = <T,>(p: Promise<T>, fallback: T) =>
    p.catch((e) => {
      if (e instanceof ApiError) return fallback;
      throw e;
    });
  try {
    const [tpl, theme, assets, surfaceList, projectSettings, previewData, navigations] = await Promise.all([
      fetchTemplate(templateId, signal),
      fetchProjectTheme(projectId.value, signal),
      listAssets(projectId.value, signal),
      fetchSurfaces(projectId.value, signal),
      optional(fetchSettings(projectId.value, signal), null),
      optional(loadPreviewData(projectId.value, signal), null),
      optional(listNavigations(projectId.value, signal), [] as Navigation[]),
    ]);
    template.value = tpl;
    images.value = assets.filter((a) => a.type === "IMAGE" && a.status !== "ARCHIVED");
    surfaces.value = surfaceList;
    settings.value = projectSettings;
    data.value = previewData;
    menus.value = navigations;
    loadFonts(tpl.fonts.map((f) => f.family));
    reset(theme);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "PROJECT_NOT_INITIALIZED") notInitialized.value = true;
    else loadError.value = e;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}
watch(projectId, load, { immediate: true });
onBeforeUnmount(() => controller?.abort());

// --- Form ---------------------------------------------------------------------------------------

const form = reactive({
  values: {
    headingFont: "",
    bodyFont: "",
    primaryColor: "#000000",
    secondaryColor: "#000000",
    backgroundColor: "#ffffff",
    textColor: "#000000",
    cornerRadius: "SOFT",
    density: "REGULAR",
  } as StyleValues,
  presetKey: null as string | null,
  wordmark: "",
  logoAssetId: null as string | null,
  shell: {} as Record<string, string>,
});
const snapshot = ref("");
const serialize = () => JSON.stringify(form);
const dirty = computed(() => snapshot.value !== "" && serialize() !== snapshot.value);

function reset(theme: ProjectTheme) {
  stored.value = theme;
  const e = theme.effective;
  form.values = { ...e, primaryColor: e.primaryColor.toLowerCase(), secondaryColor: e.secondaryColor.toLowerCase(), backgroundColor: e.backgroundColor.toLowerCase(), textColor: e.textColor.toLowerCase() };
  form.presetKey = theme.stylePresetKey;
  form.wordmark = theme.shell?.brandWordmark ?? "";
  form.logoAssetId = theme.logoAssetId;
  const shell: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(template.value?.shellSchema ?? {})) {
    const value = theme.shell?.[key] ?? template.value?.defaultShell[key];
    shell[key] = value && allowed.includes(value) ? value : allowed[0];
  }
  form.shell = shell;
  snapshot.value = serialize();
}

// --- Style ---------------------------------------------------------------------------------------

const presets = computed(() => template.value?.stylePresets ?? []);
const preset = computed(() => presets.value.find((p) => p.key === form.presetKey) ?? null);
const family = (key: string) => template.value?.fonts.find((f) => f.key === key)?.family ?? key;
const sameColour = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const STYLE_FIELDS = ["headingFont", "bodyFont", "primaryColor", "secondaryColor", "backgroundColor", "textColor", "cornerRadius", "density"] as const;

function matches(p: StylePreset): boolean {
  return STYLE_FIELDS.every((f) => (f.endsWith("Color") ? sameColour(p[f], form.values[f]) : p[f] === form.values[f]));
}
/** Custom once any value differs from the preset (`04` §9, `stylePresetModified`). */
const custom = computed(() => !preset.value || !matches(preset.value));
const styleName = computed(() => (custom.value ? "Custom" : preset.value!.name));
const summary = computed(() =>
  [pairName(form.values.headingFont, form.values.bodyFont), cornersLabel(form.values as unknown as StylePreset), spacingLabel(form.values as unknown as StylePreset)].join(" · "),
);
const swatches = computed(() => [form.values.primaryColor, form.values.secondaryColor, form.values.backgroundColor, form.values.textColor]);

const choosingPreset = ref(false);
function choosePreset(p: StylePreset) {
  form.presetKey = p.key;
  form.values = {
    headingFont: p.headingFont,
    bodyFont: p.bodyFont,
    primaryColor: p.primaryColor.toLowerCase(),
    secondaryColor: p.secondaryColor.toLowerCase(),
    backgroundColor: p.backgroundColor.toLowerCase(),
    textColor: p.textColor.toLowerCase(),
    cornerRadius: p.cornerRadius,
    density: p.density,
  };
  choosingPreset.value = false;
}
const presetLine = (p: StylePreset) => [pairName(p.headingFont, p.bodyFont), cornersLabel(p), spacingLabel(p)].join(" · ");

const fineTuneOpen = ref(false);

const pairs = computed<FontPair[]>(() =>
  template.value ? offeredPairs(template.value.themeValues, form.values) : [],
);
const pairInUse = (p: FontPair) => p.headingFont === form.values.headingFont && p.bodyFont === form.values.bodyFont;
function choosePair(p: FontPair) {
  form.values.headingFont = p.headingFont;
  form.values.bodyFont = p.bodyFont;
}

// --- Colours and contrast ------------------------------------------------------------------------

const HEX = /^#[0-9a-fA-F]{6}$/;
const COLOURS = [
  { field: "primaryColor", label: "Primary", hint: "Header, buttons and the bottom bar." },
  { field: "secondaryColor", label: "Secondary", hint: "Accents and highlights." },
  { field: "backgroundColor", label: "Background", hint: "Behind every screen." },
  { field: "textColor", label: "Text", hint: "All running text." },
] as const;
type ColourField = (typeof COLOURS)[number]["field"];

const colourValid = (field: ColourField) => HEX.test(form.values[field]);
function setColour(field: ColourField, value: string) {
  form.values[field] = value.trim().toLowerCase();
}

/** The `14` §2 thresholds: 4.5:1 for text, 3:1 for the primary and secondary colours, both on the background. */
const checks = computed(() => {
  const v = form.values;
  const rows = [
    { label: "Text on background", a: v.textColor, minimum: 4.5 },
    { label: "Primary on background", a: v.primaryColor, minimum: 3 },
    { label: "Secondary on background", a: v.secondaryColor, minimum: 3 },
  ];
  return rows.map((r) => {
    const valid = HEX.test(r.a) && HEX.test(v.backgroundColor);
    const ratio = valid ? contrast(r.a, v.backgroundColor) : null;
    return { ...r, ratio, passes: ratio !== null && ratio >= r.minimum };
  });
});
const contrastFails = computed(() => checks.value.some((c) => !c.passes));
const coloursInvalid = computed(() => COLOURS.some((c) => !colourValid(c.field)));

// --- Shape and spacing --------------------------------------------------------------------------

const CORNERS: { value: CornerRadius; label: string }[] = [
  { value: "SHARP", label: "Sharp" },
  { value: "SOFT", label: "Soft" },
  { value: "ROUND", label: "Round" },
];
const DENSITIES: { value: Density; label: string }[] = [
  { value: "COMPACT", label: "Compact" },
  { value: "REGULAR", label: "Regular" },
  { value: "SPACIOUS", label: "Spacious" },
];
const cornerOptions = computed(() => CORNERS.filter((c) => template.value?.themeValues.cornerRadius.includes(c.value) ?? true));
const densityOptions = computed(() => DENSITIES.filter((d) => template.value?.themeValues.density.includes(d.value) ?? true));

// --- Shell --------------------------------------------------------------------------------------

const VALUE_LABELS: Record<string, string> = {
  HEADER: "Header",
  FOOTER: "Footer",
  OFF: "Off",
  BOTTOM_BAR: "Bottom bar",
  BURGER: "Burger",
  TILES: "Touch tiles",
  HEADER_MENU: "Header menu",
};
const surfaceOn = (name: string) => surfaces.value.some((s) => s.surface === name && s.enabled);
const capabilityOn = (c: string) => !settings.value || (settings.value.capabilities.includes(c as never) && settings.value.featureConfiguration[c as never] !== false);

interface ShellRow {
  key: string;
  title: string;
  hint: string;
  /** Why the row does not apply now, or null. */
  off: string | null;
}
const shellRows = computed<ShellRow[]>(() => {
  const schema = template.value?.shellSchema ?? {};
  const rows: ShellRow[] = [
    {
      key: "mobileMenu",
      title: "Menu on mobile",
      hint: "The main menu as a bar of buttons at the bottom of the screen, or behind a burger button.",
      off: surfaceOn("MOBILE") ? null : "The Mobile surface is off in App settings → Surfaces.",
    },
    {
      key: "kioskHome",
      title: "Kiosk home",
      hint: "Touch tiles put the main menu on the screen as targets. A header menu keeps the same chrome as Web.",
      off: surfaceOn("KIOSK") ? null : "The Kiosk surface is off in App settings → Surfaces.",
    },
    {
      key: "languageSwitcher",
      title: "Language switcher",
      hint: "Where visitors change language. Shown only while the Project has more than one language.",
      off: null,
    },
    {
      key: "search",
      title: "Search",
      hint: "Search across Places, Points of Interest, Routes and Guides.",
      off: capabilityOn("SEARCH") ? null : "Search is off in App settings → Features.",
    },
    {
      key: "feedback",
      title: "Feedback",
      hint: "Lets visitors send a comment about what they are looking at.",
      off: capabilityOn("FEEDBACK") ? null : "Feedback is off in App settings → Features.",
    },
  ];
  return rows.filter((r) => schema[r.key]?.length);
});
const shellOptions = (key: string) => (template.value?.shellSchema[key] ?? []).map((v) => ({ value: v, label: VALUE_LABELS[v] ?? v }));

// --- Preview ------------------------------------------------------------------------------------

const previewSurfaces = computed<Surface[]>(() => {
  const on = (["WEB", "MOBILE", "KIOSK"] as const).filter((s) => surfaceOn(s));
  return on.length ? on : ["WEB"];
});
const surface = ref<Surface>("WEB");
watch(previewSurfaces, (list) => {
  if (!list.includes(surface.value)) surface.value = list[0];
});

const logoUrl = computed(() => images.value.find((a) => a.id === form.logoAssetId)?.url ?? null);
const previewTheme = computed<PreviewTheme>(() => {
  const v = form.values;
  const colour = (value: string, fallback: string) => (HEX.test(value) ? value : fallback);
  const shell = form.shell;
  return {
    styleName: styleName.value,
    styleKey: form.presetKey,
    primary: colour(v.primaryColor, "#4c1d8b"),
    secondary: colour(v.secondaryColor, "#b4235a"),
    background: colour(v.backgroundColor, "#ffffff"),
    text: colour(v.textColor, "#030712"),
    headingFont: headingStack(family(v.headingFont)),
    bodyFont: bodyStack(family(v.bodyFont)),
    cornerRadius: v.cornerRadius,
    density: v.density,
    shell: {
      languageSwitcher: (data.value?.languages.length ?? 2) > 1 ? ((shell.languageSwitcher as PreviewTheme["shell"]["languageSwitcher"]) ?? "OFF") : "OFF",
      search: shell.search === "HEADER" && capabilityOn("SEARCH") ? "HEADER" : "OFF",
      feedback: shell.feedback === "FOOTER" && capabilityOn("FEEDBACK") ? "FOOTER" : "OFF",
      mobileMenu: shell.mobileMenu === "BURGER" ? "BURGER" : "BOTTOM_BAR",
      kioskHome: shell.kioskHome === "TILES" ? "TILES" : "HEADER_MENU",
    },
    logoUrl: logoUrl.value,
    compactLogoUrl: logoUrl.value,
    wordmark: form.wordmark.trim() || null,
  };
});
const defaultLanguage = computed(() => data.value?.languages.find((l) => l.isDefault)?.languageCode ?? null);
const menuOf = (context: "PRIMARY" | "FOOTER") =>
  data.value ? previewMenu(menus.value.find((m) => m.context === context), { data: data.value, language: defaultLanguage.value, defaultLanguage: defaultLanguage.value }) : [];
const emptyData: PreviewData = { places: [], pois: [], routes: [], guides: [], events: [], assets: [], maps: [], languages: [], triggers: [], categories: [], floorPlans: [] };

// --- Save ---------------------------------------------------------------------------------------

const saving = ref(false);
const saveError = ref<ApiError | null>(null);
const fieldErrors = ref<Record<string, string>>({});

const FIELD_LABELS: Record<string, string> = {
  headingFont: "Title font",
  bodyFont: "Body font",
  primaryColor: "Primary colour",
  secondaryColor: "Secondary colour",
  backgroundColor: "Background colour",
  textColor: "Text colour",
  cornerRadius: "Corner radius",
  density: "Density",
  stylePresetKey: "Style",
  logoAssetId: "Logo image",
  "shell.brandWordmark": "Wordmark",
  "shell.languageSwitcher": "Language switcher",
  "shell.search": "Search",
  "shell.feedback": "Feedback",
  "shell.mobileMenu": "Menu on mobile",
  "shell.kioskHome": "Kiosk home",
};

const blocked = computed(() => (coloursInvalid.value ? "Every colour needs the form #RRGGBB." : contrastFails.value ? "Some colours do not reach the contrast visitors need." : null));

async function save(version = stored.value?.version) {
  if (!stored.value || version === undefined) return;
  saving.value = true;
  saveError.value = null;
  fieldErrors.value = {};
  try {
    const s = stored.value;
    const saved = await updateProjectTheme(projectId.value, {
      ...form.values,
      stylePresetKey: form.presetKey,
      logoAssetId: form.logoAssetId,
      // Not edited here: kept as they are.
      compactLogoAssetId: s.compactLogoAssetId,
      faviconAssetId: s.faviconAssetId,
      splashAssetId: s.splashAssetId,
      shell: { ...form.shell, brandWordmark: form.wordmark.trim() || null },
      version,
    });
    reset(saved);
    forgetProjectTheme(projectId.value);
    showToast("Appearance saved", "Previews across the CMS now use it.");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    fieldErrors.value = e.fieldMessages();
    saveError.value = e;
  } finally {
    saving.value = false;
  }
}

/** `12` §5: after a `409` the author reloads, or saves over the other change. */
async function overwrite() {
  try {
    const latest = await fetchProjectTheme(projectId.value);
    await save(latest.version);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    saveError.value = e;
  }
}

const saveErrorText = computed(() => {
  const e = saveError.value;
  if (!e) return null;
  if (e.platformUnavailable) return { title: "The UNICHE platform is not reachable", detail: "Nothing was changed. Try again in a moment." };
  if (e.code === "VERSION_CONFLICT") return { title: "Someone else saved the appearance meanwhile", detail: "Reload to see their version, or save yours over it." };
  const named = Object.entries(fieldErrors.value).map(([path, message]) => `${FIELD_LABELS[path] ?? "Appearance"}: ${message}`);
  return { title: "The appearance was not saved", detail: named.join(" ") || e.message };
});
const errorAt = (path: string) => fieldErrors.value[path] ?? null;

onBeforeRouteLeave(
  () =>
    !dirty.value ||
    askConfirm({
      title: "Leave without saving?",
      body: "You have unsaved changes to the appearance. If you leave now, they are lost.",
      confirmLabel: "Leave without saving",
      cancelLabel: "Keep editing",
      danger: true,
    }),
);

const label = "mb-1 block text-2xs font-extrabold uppercase tracking-[0.08em] text-gray-700";
const cardHead = "text-xs font-extrabold uppercase tracking-[0.1em] text-gray-700";
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead title="App settings" :subtitle="section.subtitle">
      <template #actions>
        <span v-if="dirty" class="text-xs font-semibold text-[#855400]">Unsaved changes</span>
        <Button :disabled="!dirty || saving || loading || !!blocked" :title="blocked ?? undefined" @click="save()">{{ saving ? "Saving…" : "Save" }}</Button>
      </template>
    </PageHead>
    <SectionTabs :project-id="project.id" section="app-settings" />

    <div v-if="loading" class="animate-skeleton grid gap-6 xl:grid-cols-[minmax(0,1fr)_23.75rem]" role="status" aria-busy="true" aria-label="Loading the appearance">
      <div class="space-y-4">
        <div class="h-20 rounded-lg border bg-card"></div>
        <div class="h-16 rounded-lg border bg-card"></div>
        <div class="h-40 rounded-lg border bg-card"></div>
      </div>
      <div class="h-[25rem] rounded-lg border bg-card"></div>
    </div>

    <div v-else-if="notInitialized" class="max-w-[40rem] rounded-lg border bg-card px-4 py-4">
      <strong class="block text-sm font-bold">No style yet</strong>
      <p class="mt-1 text-sm text-muted-foreground">
        The appearance comes from the Template and style chosen when the Project is created. Finish
        <RouterLink :to="{ name: 'project-create', query: { resume: project.id } }" class="font-semibold text-primary">Create a Project</RouterLink>
        first.
      </p>
    </div>

    <div v-else-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">
        {{ loadError.platformUnavailable ? "The UNICHE platform is not reachable" : "The appearance could not be loaded" }}
      </strong>
      <p v-if="loadError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ loadError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <div v-else-if="template && stored" class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23.75rem]">
      <div class="flex min-w-0 flex-col gap-4" :aria-busy="saving">
        <div v-if="saveErrorText" role="alert" class="rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-3.5">
          <strong class="block text-sm font-bold text-destructive">{{ saveErrorText.title }}</strong>
          <p class="mt-0.5 text-sm text-gray-700">{{ saveErrorText.detail }}</p>
          <p v-if="saveError?.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ saveError.requestId }}</p>
          <div v-if="saveError?.code === 'VERSION_CONFLICT'" class="mt-3 flex gap-2">
            <Button variant="outline" size="sm" @click="load">Reload</Button>
            <Button size="sm" :disabled="saving" @click="overwrite">Save mine over it</Button>
          </div>
        </div>

        <!-- Style: one line, "Change" opens the presets (`12` §3). -->
        <section class="rounded-lg border bg-card px-5 py-4" aria-labelledby="style-heading">
          <div class="flex flex-wrap items-center gap-4">
            <span
              class="flex h-11 w-12 flex-none items-center justify-center rounded-md text-lg font-bold"
              :style="{ background: previewTheme.primary, color: inkOn(previewTheme.primary), fontFamily: previewTheme.headingFont }"
              aria-hidden="true"
            >Aa</span>
            <div class="min-w-[12rem] flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span id="style-heading" class="text-2xs font-extrabold uppercase tracking-[0.1em] text-gray-700">Style</span>
                <strong class="text-base font-bold">{{ styleName }}</strong>
                <span class="rounded-full bg-secondary px-2 py-px text-2xs font-bold uppercase tracking-[0.06em] text-primary">{{ custom ? "Custom" : "Preset" }}</span>
              </div>
              <p class="text-xs text-muted-foreground">
                {{ summary }}<template v-if="custom && preset"> · based on {{ preset.name }}</template>
              </p>
            </div>
            <span class="flex items-center gap-1" aria-hidden="true">
              <span v-for="(c, i) in swatches" :key="i" class="h-4 w-4 rounded-full ring-1 ring-inset ring-black/15" :style="{ background: HEX.test(c) ? c : 'transparent' }"></span>
            </span>
            <Button variant="outline" size="sm" :aria-expanded="choosingPreset" aria-controls="preset-grid" @click="choosingPreset = !choosingPreset">
              {{ choosingPreset ? "Close" : "Change" }}
            </Button>
          </div>

          <div v-if="choosingPreset" id="preset-grid" class="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2 2xl:grid-cols-3">
            <button
              v-for="p in presets"
              :key="p.key"
              type="button"
              :aria-pressed="form.presetKey === p.key && !custom"
              class="overflow-hidden rounded-lg border text-left transition-colors hover:border-primary/60"
              :class="form.presetKey === p.key && !custom ? 'border-primary shadow-[0_0_0_1px_hsl(var(--primary))]' : ''"
              @click="choosePreset(p)"
            >
              <span class="flex items-center gap-2 px-3 py-2.5" :style="{ background: p.primaryColor, color: inkOn(p.primaryColor) }">
                <span class="text-lg font-bold leading-none" :style="{ fontFamily: headingStack(family(p.headingFont)) }" aria-hidden="true">Aa</span>
                <span class="ml-auto flex gap-0.5" aria-hidden="true">
                  <span v-for="c in [p.secondaryColor, p.backgroundColor, p.textColor]" :key="c" class="h-3 w-3 rounded-sm ring-1 ring-white/60" :style="{ background: c }"></span>
                </span>
              </span>
              <span class="block px-3 py-2.5">
                <span class="flex items-center gap-2">
                  <strong class="text-sm font-bold">{{ p.name }}</strong>
                  <span v-if="form.presetKey === p.key && !custom" class="ml-auto text-2xs font-extrabold uppercase tracking-[0.06em] text-primary">In use</span>
                  <span v-else-if="p.suggested" class="ml-auto text-2xs font-bold text-muted-foreground">Suggested</span>
                </span>
                <span class="block text-xs text-muted-foreground">{{ presetLine(p) }}</span>
                <span class="mt-1 block text-xs text-muted-foreground">{{ p.description }}</span>
              </span>
            </button>
            <p v-if="custom" class="text-xs text-muted-foreground sm:col-span-2 2xl:col-span-3">
              Choosing a style replaces the fonts, colours, corners and spacing; the brand and the chrome stay as they are.
            </p>
          </div>
        </section>

        <!-- Fine-tune: closed by default (`12` §3). -->
        <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="fine-tune-heading">
          <div class="flex flex-wrap items-center gap-3 px-5 py-4">
            <div class="min-w-[12rem] flex-1">
              <h2 id="fine-tune-heading" class="text-sm font-bold">Fine-tune this style</h2>
              <p class="text-xs text-muted-foreground">
                Typography, colours, corner radius and spacing come from {{ preset?.name ?? "the style" }}. Change any of them to go Custom.
              </p>
            </div>
            <button
              type="button"
              class="text-xs font-extrabold uppercase tracking-[0.06em] text-primary"
              :aria-expanded="fineTuneOpen"
              aria-controls="fine-tune-body"
              @click="fineTuneOpen = !fineTuneOpen"
            >
              {{ fineTuneOpen ? "Hide" : "Open" }}
            </button>
          </div>

          <div v-if="fineTuneOpen" id="fine-tune-body" class="border-t">
            <!-- Typography -->
            <fieldset class="px-5 py-4">
              <legend class="contents">
                <span :class="cardHead">Typography</span>
              </legend>
              <p class="mb-3 mt-1 text-xs text-muted-foreground">One pairing per Project: a display face for titles, a body face for everything else.</p>
              <div class="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                <button
                  v-for="p in pairs"
                  :key="p.key"
                  type="button"
                  :aria-pressed="pairInUse(p)"
                  class="rounded-lg border px-3.5 py-3 text-left transition-colors hover:border-primary/60"
                  :class="pairInUse(p) ? 'border-primary bg-[#f6f3fb]' : ''"
                  @click="choosePair(p)"
                >
                  <span class="flex items-baseline gap-2" aria-hidden="true">
                    <span class="text-2xl leading-none" :style="{ fontFamily: headingStack(family(p.headingFont)) }">Aa</span>
                    <span class="text-sm" :style="{ fontFamily: bodyStack(family(p.bodyFont)) }">Aa</span>
                    <span v-if="pairInUse(p)" class="ml-auto text-2xs font-extrabold uppercase tracking-[0.06em] text-primary">In use</span>
                  </span>
                  <strong class="mt-1.5 block text-sm font-bold">{{ p.name }}</strong>
                  <span class="block text-xs text-muted-foreground">{{ family(p.headingFont) }} titles · {{ family(p.bodyFont) }} body</span>
                  <span class="mt-1 block text-xs text-muted-foreground">{{ p.description }}</span>
                </button>
              </div>
              <p v-if="errorAt('headingFont') || errorAt('bodyFont')" class="mt-2 text-xs font-semibold text-destructive">⚠ {{ errorAt("headingFont") ?? errorAt("bodyFont") }}</p>
            </fieldset>

            <!-- Colours -->
            <fieldset class="border-t px-5 py-4">
              <legend class="contents">
                <span :class="cardHead">Colours</span>
              </legend>
              <p class="mb-3 mt-1 text-xs text-muted-foreground">Contrast is checked live against WCAG 2.1 AA, as readiness checks it.</p>
              <div class="grid gap-4 sm:grid-cols-2">
                <div v-for="c in COLOURS" :key="c.field">
                  <label :for="`colour-${c.field}`" :class="label">{{ c.label }}</label>
                  <div class="flex items-center gap-2">
                    <input
                      type="color"
                      :value="colourValid(c.field) ? form.values[c.field] : '#000000'"
                      :aria-label="`${c.label} colour picker`"
                      class="h-9 w-10 flex-none cursor-pointer rounded border bg-card p-0.5"
                      @input="setColour(c.field, ($event.target as HTMLInputElement).value)"
                    />
                    <input
                      :id="`colour-${c.field}`"
                      :value="form.values[c.field]"
                      maxlength="7"
                      spellcheck="false"
                      :aria-invalid="!colourValid(c.field) || !!errorAt(c.field)"
                      :aria-describedby="`colour-${c.field}-hint`"
                      class="field-input w-full font-mono text-sm"
                      :class="{ invalid: !colourValid(c.field) || errorAt(c.field) }"
                      @input="setColour(c.field, ($event.target as HTMLInputElement).value)"
                    />
                  </div>
                  <p :id="`colour-${c.field}-hint`" class="mt-1 text-xs" :class="colourValid(c.field) && !errorAt(c.field) ? 'text-muted-foreground' : 'font-semibold text-destructive'">
                    <template v-if="errorAt(c.field)">⚠ {{ errorAt(c.field) }}</template>
                    <template v-else-if="!colourValid(c.field)">⚠ Use the form #RRGGBB.</template>
                    <template v-else>{{ c.hint }}</template>
                  </p>
                </div>
              </div>
              <ul class="mt-4 space-y-1.5" aria-live="polite">
                <li v-for="r in checks" :key="r.label" class="flex items-center gap-3 text-sm">
                  <span
                    class="w-12 flex-none rounded-full px-2 py-0.5 text-center text-2xs font-extrabold uppercase tracking-[0.06em]"
                    :class="r.passes ? 'bg-[#e1f3ea] text-[#17643f]' : 'bg-[#fde8ef] text-destructive'"
                  >{{ r.passes ? "Pass" : "Fail" }}</span>
                  <span class="font-semibold">{{ r.label }}</span>
                  <span class="text-xs text-muted-foreground">at least {{ r.minimum }}:1</span>
                  <span class="ml-auto font-mono text-xs">{{ r.ratio === null ? "—" : `${(Math.floor(r.ratio * 100) / 100).toFixed(2)}:1` }}</span>
                </li>
              </ul>
              <p v-if="contrastFails && !coloursInvalid" class="mt-2 text-xs font-semibold text-destructive">
                ⚠ The appearance cannot be saved until every check passes.
              </p>
            </fieldset>

            <!-- Shape and spacing -->
            <div class="border-t px-5 py-4">
              <h3 :class="cardHead">Shape and spacing</h3>
              <p class="mb-2 mt-1 text-xs text-muted-foreground">Applies to cards, tiles, media and buttons across every surface.</p>
              <div class="flex flex-wrap items-center gap-3 py-2">
                <div class="min-w-[12rem] flex-1">
                  <p class="text-sm font-bold">Corner radius</p>
                  <p class="text-xs text-muted-foreground">Sharp reads as institutional; round reads as friendly.</p>
                </div>
                <SegmentedChoice v-model="form.values.cornerRadius" :options="cornerOptions" label="Corner radius" />
              </div>
              <div class="flex flex-wrap items-center gap-3 py-2">
                <div class="min-w-[12rem] flex-1">
                  <p class="text-sm font-bold">Density</p>
                  <p class="text-xs text-muted-foreground">Compact fits more on a kiosk; spacious reads better outdoors.</p>
                </div>
                <SegmentedChoice v-model="form.values.density" :options="densityOptions" label="Density" />
              </div>
            </div>
          </div>
        </section>

        <!-- Brand -->
        <section class="rounded-lg border bg-card px-5 py-4" aria-labelledby="brand-heading">
          <h2 id="brand-heading" :class="cardHead">Brand</h2>
          <div class="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label for="brand-wordmark" :class="label">Wordmark</label>
              <input
                id="brand-wordmark"
                v-model="form.wordmark"
                maxlength="80"
                :placeholder="project.name"
                :aria-invalid="!!errorAt('shell.brandWordmark')"
                class="field-input w-full text-sm"
                :class="{ invalid: errorAt('shell.brandWordmark') }"
                aria-describedby="brand-help"
              />
              <p v-if="errorAt('shell.brandWordmark')" class="mt-1 text-xs font-semibold text-destructive">⚠ {{ errorAt("shell.brandWordmark") }}</p>
            </div>
            <div>
              <label for="brand-logo" :class="label">Logo image</label>
              <select
                id="brand-logo"
                v-model="form.logoAssetId"
                class="field-input w-full text-sm"
                :aria-invalid="!!errorAt('logoAssetId')"
                :class="{ invalid: errorAt('logoAssetId') }"
                aria-describedby="brand-help"
              >
                <option :value="null">Wordmark only</option>
                <option v-for="a in images" :key="a.id" :value="a.id">{{ a.internalName || a.originalFilename }}</option>
              </select>
              <p v-if="errorAt('logoAssetId')" class="mt-1 text-xs font-semibold text-destructive">⚠ {{ errorAt("logoAssetId") }}</p>
            </div>
          </div>
          <p id="brand-help" class="mt-3 text-xs text-muted-foreground">
            The wordmark falls back to the Project name. Upload a logo in
            <RouterLink :to="{ name: 'media', params: { projectId: project.id } }" class="font-semibold text-primary">Media</RouterLink>
            first to pick it here.
          </p>
        </section>

        <!-- Shell -->
        <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="chrome-heading">
          <h2 id="chrome-heading" class="border-b px-5 py-4" :class="cardHead">Chrome</h2>
          <div v-for="row in shellRows" :key="row.key" class="flex flex-wrap items-center gap-3 border-b border-gray-100 px-5 py-3.5 last:border-b-0">
            <div class="min-w-[12rem] flex-1" :class="{ 'opacity-60': row.off }">
              <p :id="`shell-${row.key}`" class="text-sm font-bold">{{ row.title }}</p>
              <p class="text-xs text-muted-foreground">{{ row.off ?? row.hint }}</p>
              <p v-if="errorAt(`shell.${row.key}`)" class="mt-1 text-xs font-semibold text-destructive">⚠ {{ errorAt(`shell.${row.key}`) }}</p>
            </div>
            <!-- Kept and editable while off: re-enabling the surface or capability restores it (`04` §9). -->
            <SegmentedChoice v-model="form.shell[row.key]" :options="shellOptions(row.key)" :label="row.title" :class="{ 'opacity-60': row.off }" />
          </div>
        </section>
      </div>

      <!-- Preview -->
      <aside class="min-w-0 overflow-hidden rounded-lg border bg-card xl:sticky xl:top-4" aria-labelledby="appearance-preview-heading">
        <div class="flex items-center gap-2 border-b px-4 py-3">
          <h2 id="appearance-preview-heading" :class="cardHead">Preview</h2>
          <SegmentedChoice
            v-if="previewSurfaces.length > 1"
            v-model="surface"
            class="ml-auto"
            label="Surface"
            :options="previewSurfaces.map((s) => ({ value: s, label: s === 'WEB' ? 'Web' : s === 'MOBILE' ? 'Mobile' : 'Kiosk' }))"
          />
        </div>
        <div class="bg-[#f3f4f6] p-3" :class="surface === 'MOBILE' ? 'px-12' : surface === 'KIOSK' ? 'px-16' : ''">
          <DeviceFrame :surface="surface" :lang="defaultLanguage ?? undefined" :style="themeStyle(previewTheme)">
            <PreviewApp
              :data="data ?? emptyData"
              :language="defaultLanguage"
              :default-language="defaultLanguage"
              :surface="surface"
              :app-name="project.name"
              :theme="previewTheme"
              :menu="menuOf('PRIMARY')"
              :footer="menuOf('FOOTER')"
            />
          </DeviceFrame>
        </div>
        <p class="border-t px-4 py-3 text-xs text-muted-foreground">
          Every Page is drawn inside this shell. The preview follows your changes before you save them.
        </p>
      </aside>
    </div>
  </main>
</template>
