<script setup lang="ts">
/*
 * Create a Project (`12` §4): 1. create it in the Catalogue; 2. pick a Template version and a style preset;
 * 3. languages and surfaces, then `POST /initialize`. Creation and initialization are separate systems, so a
 * Project created but not initialized reopens here at step 2 ("resume initialization", `?resume=<id>`) with the
 * values it already has (DECISIONS.md D-045, backend D-040).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowLeft, ArrowRight, Check } from "lucide-vue-next";
import { ApiError } from "@/platform/api";
import { createProject, fetchProject, SUMMARY_MAX, updateProject, type Project } from "@/platform/catalogue";
import { fetchProjectLanguages, type TextDirection } from "@/platform/languages";
import { fetchSurfaces, type SurfaceName } from "@/platform/surfaces";
import {
  fetchTemplates,
  initializeProject,
  inkOn,
  loadFonts,
  type ApplicationTemplate,
  type StylePreset,
} from "@/platform/templates";
import { groupsForTemplate, STYLE_GROUPS, STYLE_GUIDE, type StyleGroup, type StyleGuide } from "@/workspace/styleGuide";
import { KNOWN_LANGUAGES } from "@/lib/languageCatalogue";
import { SLUG_PATTERN, slugify } from "@/lib/format";
import { canCreateProjects, manageableOrganisations, projectsState, upsertProject } from "@/stores/projects";
import { showToast } from "@/stores/toast";

const router = useRouter();
const route = useRoute();

// Step 1 -----------------------------------------------------------------------------------------------

const orgId = ref("");
const name = ref("");
/** Made from the name, always lowercase; never edited (DECISIONS.md D-073). */
const slug = computed(() => slugify(name.value));
/** Optional short summary (D-072); the Catalogue does not take one, so it is saved right after creation. */
const projectSummary = ref("");
const submitting = ref(false);

const nameError = ref<string | null>(null);
const slugError = ref<string | null>(null);
const formError = ref<{ title: string; detail: string; requestId: string | null } | null>(null);

/** The Project once step 1 succeeded, or the one being resumed. */
const created = ref<Project | null>(null);
const resuming = ref(false);
const resumeError = ref<ApiError | null>(null);

watch(
  manageableOrganisations,
  (orgs) => {
    if (!orgs.some((o) => o.id === orgId.value)) orgId.value = orgs[0]?.id ?? "";
  },
  { immediate: true },
);

// A new name makes a new slug, so a "slug already used" message no longer applies.
watch(name, () => {
  slugError.value = null;
});

const selectedOrgName = computed(
  () => manageableOrganisations.value.find((o) => o.id === orgId.value)?.name ?? "",
);

function validate(): boolean {
  nameError.value = name.value.trim() ? null : "Enter a name. It identifies the Project in the Catalogue and in the picker.";
  slugError.value = !nameError.value && !SLUG_PATTERN.test(slug.value)
    ? "The name needs at least one letter or digit to make the slug from."
    : null;
  return !nameError.value && !slugError.value;
}

async function submit() {
  formError.value = null;
  if (created.value) return saveEdits();
  if (!validate() || submitting.value) return;
  submitting.value = true;
  try {
    let project = await createProject(orgId.value, { name: name.value.trim(), slug: slug.value });
    let summaryFailed = false;
    if (projectSummary.value.trim()) {
      // The Project exists from here on: a failed summary never blocks the steps, it is added later in Settings.
      try {
        project = await updateProject(project.id, { name: project.name, summary: projectSummary.value.trim() });
      } catch (e) {
        if (!(e instanceof ApiError)) throw e;
        summaryFailed = true;
      }
    }
    upsertProject(project);
    created.value = project;
    // A reload or a return from the picker resumes this Project at step 2.
    await router.replace({ query: { resume: project.id } });
    if (summaryFailed) {
      showToast("Project created, summary not saved", "Add the summary later in Project → Settings.", "warning");
    } else {
      showToast("Project created", "If you leave now, the picker offers to resume initialization.");
    }
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    showError(e);
  } finally {
    submitting.value = false;
  }
}

/** Step 1 reopened after creation: the name and summary edited, the slug and organisation kept (D-074). */
const step1Dirty = computed(
  () => !!created.value && (name.value.trim() !== created.value.name || projectSummary.value.trim() !== (created.value.summary ?? "")),
);

async function saveEdits() {
  const project = created.value!;
  nameError.value = name.value.trim() ? null : "Enter a name. It identifies the Project in the Catalogue and in the picker.";
  if (nameError.value || submitting.value) return;
  if (!step1Dirty.value) {
    step.value = 2;
    return;
  }
  submitting.value = true;
  try {
    const updated = await updateProject(project.id, { name: name.value.trim(), summary: projectSummary.value.trim() });
    upsertProject(updated);
    created.value = updated;
    showToast("Changes saved", "The Project's name and summary are up to date.");
    step.value = 2;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 400 || e.status === 422) {
      const byField = e.fieldMessages();
      if (byField.name) nameError.value = byField.name;
      if (!byField.name) formError.value = { title: "The changes were not saved", detail: e.message, requestId: e.requestId };
    } else {
      formError.value = {
        title: e.platformUnavailable ? "The UNICHE platform is not reachable" : "The changes were not saved",
        detail: e.platformUnavailable
          ? "Nothing was changed. Try again in a moment."
          : e.status === 403
            ? `Only managers of ${createdOrgName.value} can rename this Project.`
            : e.message,
        requestId: e.requestId,
      };
    }
  } finally {
    submitting.value = false;
  }
}

/** The organisation the created Project belongs to, which cannot change. */
const createdOrgName = computed(
  () => manageableOrganisations.value.find((o) => o.id === created.value?.orgId)?.name ?? selectedOrgName.value,
);

function showError(e: ApiError) {
  switch (e.status) {
    case 409:
      slugError.value = `Another Project in ${selectedOrgName.value} already uses the slug ${slug.value}. Choose a different name.`;
      return;
    case 403:
      formError.value = {
        title: "The UNICHE Catalogue did not allow this",
        detail: `Only managers of ${selectedOrgName.value} can create Projects in it.`,
        requestId: e.requestId,
      };
      return;
    case 400:
    case 422:
      formError.value = {
        title: "The UNICHE Catalogue rejected the Project",
        detail: "Check the name, then try again.",
        requestId: e.requestId,
      };
      return;
    default:
      formError.value = {
        title: e.platformUnavailable ? "The UNICHE platform is not reachable" : "The Project could not be created",
        detail: e.platformUnavailable
          ? "Nothing was created. Try again in a moment."
          : e.message,
        requestId: e.requestId,
      };
  }
}

/** Reopens a Project created earlier at step 2, with its current languages and surfaces. */
async function resume(projectId: string) {
  resuming.value = true;
  resumeError.value = null;
  try {
    const project = await fetchProject(projectId);
    if (project.initialized) {
      await router.replace({ name: "project", params: { projectId } });
      return;
    }
    created.value = project;
    name.value = project.name;
    projectSummary.value = project.summary ?? "";
    const [languages, surfaces] = await Promise.all([fetchProjectLanguages(projectId), fetchSurfaces(projectId)]);
    if (languages.languages.length) {
      chosenLanguages.value = languages.languages.map((l) => ({
        languageCode: l.languageCode,
        displayName: l.displayName,
        direction: l.direction,
      }));
      defaultLanguage.value = languages.languages.find((l) => l.isDefault)?.languageCode ?? languages.languages[0].languageCode;
      languagesTouched.value = true;
    }
    const enabled = surfaces.filter((s) => s.enabled).map((s) => s.surface);
    if (enabled.length) {
      chosenSurfaces.value = new Set(enabled);
      surfacesTouched.value = true;
    }
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    resumeError.value = e;
  } finally {
    resuming.value = false;
  }
}

// Step 2 -----------------------------------------------------------------------------------------------

const templates = ref<ApplicationTemplate[]>([]);
const templatesLoading = ref(true);
const templatesError = ref<ApiError | null>(null);
const templateId = ref("");
const presetKey = ref("");
/** Whether the author picked a style; until then the selection follows the Template's suggestion. */
const presetPicked = ref(false);
const styleDone = ref(false);

const template = computed(() => templates.value.find((t) => t.id === templateId.value) ?? null);
const preset = computed<StylePreset | null>(
  () => template.value?.stylePresets.find((p) => p.key === presetKey.value) ?? null,
);
const fontFamily = (key: string) => template.value?.fonts.find((f) => f.key === key)?.family ?? key;

let controller: AbortController | null = null;
async function loadTemplates() {
  controller?.abort();
  controller = new AbortController();
  templatesLoading.value = true;
  templatesError.value = null;
  try {
    templates.value = await fetchTemplates(controller.signal);
    if (!template.value && templates.value.length) chooseTemplate(templates.value[0].id);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    templatesError.value = e;
  } finally {
    templatesLoading.value = false;
  }
}

function chooseTemplate(id: string) {
  templateId.value = id;
  const t = template.value!;
  if (!presetPicked.value || !t.stylePresets.some((p) => p.key === presetKey.value)) {
    presetKey.value = t.defaultStylePreset;
    presetPicked.value = false;
  }
  if (!languagesTouched.value) {
    chosenLanguages.value = t.defaultLanguages.map((l) => ({
      languageCode: l.languageCode,
      displayName: l.displayName,
      direction: l.direction,
    }));
    defaultLanguage.value = t.defaultLanguages.find((l) => l.isDefault)?.languageCode ?? t.defaultLanguages[0]?.languageCode ?? "";
  }
  if (!surfacesTouched.value) chosenSurfaces.value = new Set(t.supportedSurfaces);
  loadFonts(t.fonts.map((f) => f.family));
}

function choosePreset(key: string) {
  presetKey.value = key;
  presetPicked.value = true;
}

const RADIUS: Record<string, { card: string; label: string }> = {
  SHARP: { card: "0px", label: "Square" },
  SOFT: { card: "8px", label: "Soft" },
  ROUND: { card: "16px", label: "Round" },
};
const DENSITY: Record<string, { pad: string; gap: string; label: string }> = {
  COMPACT: { pad: "9px 10px", gap: "6px", label: "Compact" },
  REGULAR: { pad: "12px 13px", gap: "9px", label: "Regular" },
  SPACIOUS: { pad: "16px 17px", gap: "13px", label: "Spacious" },
};

/** What a preset is for (D-116); a preset the guide does not know falls back to its own description. */
function guideOf(p: StylePreset): StyleGuide {
  return STYLE_GUIDE[p.key] ?? { group: "OTHER" as StyleGroup, bestFor: p.description, why: p.description };
}
/** The Template's presets by kind of place, the groups that fit the Template first; unknown presets last. */
const styleGroups = computed(() => {
  const t = template.value;
  if (!t) return [];
  const order = groupsForTemplate(t.key);
  const groups = order
    .map((key, i) => {
      const meta = STYLE_GROUPS.find((g) => g.key === key)!;
      return { ...meta, fits: i === 0 && fitsTemplate(t.key), presets: t.stylePresets.filter((p) => guideOf(p).group === key) };
    })
    .filter((g) => g.presets.length);
  const other = t.stylePresets.filter((p) => !STYLE_GUIDE[p.key]);
  if (other.length) groups.push({ key: "OTHER" as StyleGroup, label: "Other styles", hint: "", fits: false, presets: other });
  return groups;
});
const fitsTemplate = (key: string) => key.startsWith("museum") || key.startsWith("outdoor") || key.startsWith("multi-region");

function presetSummary(p: StylePreset): string {
  return `${fontFamily(p.headingFont)} and ${fontFamily(p.bodyFont)} · ${RADIUS[p.cornerRadius]?.label ?? p.cornerRadius} corners · ${
    DENSITY[p.density]?.label ?? p.density
  } spacing`;
}

// Step 3 -----------------------------------------------------------------------------------------------

const chosenLanguages = ref<{ languageCode: string; displayName: string; direction: TextDirection }[]>([]);
const defaultLanguage = ref("");
const languagesTouched = ref(false);
const chosenSurfaces = ref(new Set<SurfaceName>());
const surfacesTouched = ref(false);
const addLanguageCode = ref("");

const addableLanguages = computed(() =>
  KNOWN_LANGUAGES.filter((k) => !chosenLanguages.value.some((l) => l.languageCode === k.code)),
);

function addLanguage() {
  const known = KNOWN_LANGUAGES.find((k) => k.code === addLanguageCode.value);
  if (!known) return;
  chosenLanguages.value = [...chosenLanguages.value, { languageCode: known.code, displayName: known.displayName, direction: known.direction }];
  if (!defaultLanguage.value) defaultLanguage.value = known.code;
  addLanguageCode.value = "";
  languagesTouched.value = true;
}

function removeLanguage(code: string) {
  chosenLanguages.value = chosenLanguages.value.filter((l) => l.languageCode !== code);
  if (defaultLanguage.value === code) defaultLanguage.value = chosenLanguages.value[0]?.languageCode ?? "";
  languagesTouched.value = true;
}

function makeDefault(code: string) {
  defaultLanguage.value = code;
  languagesTouched.value = true;
}

function toggleSurface(surface: SurfaceName) {
  const next = new Set(chosenSurfaces.value);
  if (next.has(surface)) next.delete(surface);
  else next.add(surface);
  chosenSurfaces.value = next;
  surfacesTouched.value = true;
}

const SURFACE_COPY: Record<SurfaceName, { label: string; note: string }> = {
  WEB: { label: "Web", note: "Browser app, at the organisation's web address" },
  MOBILE: { label: "Mobile", note: "Installable app with beacons and offline use" },
  KIOSK: { label: "Kiosk", note: "A fixed screen in the venue" },
};

/** The surfaces sent: those chosen among the Template's, in its order. */
const surfacesToSend = computed(() => (template.value?.supportedSurfaces ?? []).filter((s) => chosenSurfaces.value.has(s)));

const summary = computed(() => {
  if (!template.value || !preset.value) return "";
  const langs = chosenLanguages.value.map((l) => l.displayName).join(", ") || "no language";
  const def = chosenLanguages.value.find((l) => l.languageCode === defaultLanguage.value)?.displayName ?? "—";
  const surfaces = surfacesToSend.value.map((s) => SURFACE_COPY[s].label).join(", ") || "no surface";
  return `${template.value.name} v${template.value.version} · ${preset.value.name} · ${langs} · default ${def} · ${surfaces}`;
});

const initializing = ref(false);
const initErrors = ref<{ title: string; items: string[]; requestId: string | null } | null>(null);

function localProblems(): string[] {
  const problems: string[] = [];
  if (!chosenLanguages.value.length) problems.push("Languages: pick at least one; the default language cannot be removed later.");
  if (!surfacesToSend.value.length) {
    problems.push(`Surfaces: pick at least one of ${(template.value?.supportedSurfaces ?? []).map((s) => SURFACE_COPY[s].label).join(", ")}.`);
  }
  return problems;
}

/** Where an `initialize` field error belongs, in the words of this page. */
function describeInitPath(path: string): string {
  const lang = /^languages\[(\d+)\]/.exec(path);
  if (lang) return `Language ${chosenLanguages.value[Number(lang[1])]?.displayName ?? Number(lang[1]) + 1}`;
  const surface = /^surfaces\[(\d+)\]/.exec(path);
  if (surface) return `Surface ${SURFACE_COPY[surfacesToSend.value[Number(surface[1])]]?.label ?? Number(surface[1]) + 1}`;
  if (path === "templateId") return "Template";
  if (path === "stylePreset") return "Style";
  if (path === "defaultLanguage") return "Default language";
  if (path === "languages") return "Languages";
  if (path === "surfaces") return "Surfaces";
  return "Initialization";
}

async function initialize() {
  const project = created.value;
  if (!project || !template.value || !preset.value || initializing.value) return;
  initErrors.value = null;
  const problems = localProblems();
  if (problems.length) {
    initErrors.value = { title: "Check languages and surfaces", items: problems, requestId: null };
    return;
  }
  initializing.value = true;
  try {
    const initialized = await initializeProject(project.id, {
      templateId: template.value.id,
      stylePreset: preset.value.key,
      languages: chosenLanguages.value,
      defaultLanguage: defaultLanguage.value,
      surfaces: surfacesToSend.value,
    });
    upsertProject(initialized);
    showToast("Project initialized", `${template.value.name} set up its Categories and the ${preset.value.name} style. The Application starts in DRAFT.`);
    await router.push({ name: "project", params: { projectId: project.id } });
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "PROJECT_ALREADY_INITIALIZED") {
      await router.push({ name: "project", params: { projectId: project.id } });
      return;
    }
    const items = e.fieldErrors.length
      ? e.fieldErrors.map((f) => `${describeInitPath(f.path)}: ${f.message}`)
      : [e.platformUnavailable ? "The UNICHE platform is not reachable. Nothing was initialized; try again in a moment." : e.message];
    initErrors.value = { title: "The Project was not initialized", items, requestId: e.requestId };
  } finally {
    initializing.value = false;
  }
}

// Page -----------------------------------------------------------------------------------------------

onMounted(() => {
  void loadTemplates();
  const id = route.query.resume;
  if (typeof id === "string" && id) void resume(id);
});
onBeforeUnmount(() => controller?.abort());

const step1Done = computed(() => !!created.value);
const step3Open = computed(() => step1Done.value && styleDone.value);

// Stepper (DECISIONS.md D-071) ------------------------------------------------------------------------------
// One step on screen at a time. Forward only through each step's primary action; back to any step already reached.
// Step 1 cannot be undone once the Catalogue created the Project, so going back to it shows the Project read-only.

type StepNumber = 1 | 2 | 3;
const STEPS: { n: StepNumber; label: string; short: string }[] = [
  { n: 1, label: "Create the Project", short: "Project" },
  { n: 2, label: "Template and style", short: "Template" },
  { n: 3, label: "Languages and surfaces", short: "Languages" },
];
const step = ref<StepNumber>(1);
/** The furthest step the author may open: step 2 once the Project exists, step 3 once the style is confirmed. */
const furthest = computed<StepNumber>(() => (step3Open.value ? 3 : step1Done.value ? 2 : 1));
const stepHeading = ref<HTMLElement | null>(null);
/** Share of the progress rail filled: the middle of the current step's segment. */
const progress = computed(() => ((step.value - 0.5) / STEPS.length) * 100);

function goTo(n: StepNumber) {
  if (n > furthest.value || n === step.value) return;
  step.value = n;
}
function back() {
  if (step.value > 1) step.value = (step.value - 1) as StepNumber;
}
function confirmStyle() {
  styleDone.value = true;
  step.value = 3;
}

// The new step's heading takes focus, so keyboard and screen-reader users land on what changed (`14` §4).
watch(step, async () => {
  await nextTick();
  stepHeading.value?.focus();
});
// Step 1 succeeding, or a resumed Project loading, moves on to step 2.
watch(created, (project, before) => {
  if (project && !before) step.value = 2;
});

function close() {
  if (window.history.state?.back) {
    router.back();
  } else {
    void router.push({ name: "home" });
  }
}
</script>

<template>
  <main class="min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <div class="mx-auto w-full max-w-[53.75rem] pb-10">
      <div class="mb-6 flex items-start gap-6">
        <div class="min-w-0 flex-1">
          <h1 class="text-2xl font-bold leading-tight tracking-[-0.01em]">Create a Project</h1>
          <p class="mt-1.5 max-w-[35rem] text-sm text-muted-foreground">
            Three steps: create the Project, pick a Template and a style, then its languages and surfaces. If you leave
            after the first step, the picker lets you resume.
          </p>
        </div>
        <button
          type="button"
          class="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full border bg-card px-3.5 py-2 text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground hover:border-destructive hover:text-destructive"
          @click="close"
        >
          <span class="text-sm leading-none" aria-hidden="true">✕</span>Close
        </button>
      </div>

      <div
        v-if="resuming || (!created && (projectsState.status === 'loading' || projectsState.status === 'idle'))"
        class="animate-skeleton rounded-lg border bg-card px-6 py-6"
        aria-busy="true"
      >
        <div class="mb-4 h-3.5 w-1/3 rounded bg-[#dcdde2]"></div>
        <div class="h-11 w-full max-w-[28.75rem] rounded-lg bg-[#e6e7eb]"></div>
        <span class="sr-only">{{ resuming ? "Loading the Project" : "Loading your organisations" }}</span>
      </div>

      <div v-else-if="resumeError" role="alert" class="rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
        <strong class="block text-sm font-bold text-destructive">
          {{ resumeError.status === 404 ? "This Project is not available" : "The Project could not be loaded" }}
        </strong>
        <p class="mt-1 text-sm text-gray-700">
          {{ resumeError.status === 404 ? "It no longer exists in the UNICHE Catalogue, or you are no longer a member of it." : resumeError.message }}
        </p>
        <p v-if="resumeError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ resumeError.requestId }}</p>
      </div>

      <div
        v-else-if="!created && !canCreateProjects"
        role="alert"
        class="rounded-lg border border-l-[3px] border-l-[#855400] bg-card px-4 py-4"
      >
        <strong class="block text-sm font-bold">You cannot create Projects</strong>
        <p class="mt-1 text-sm text-gray-700">
          The UNICHE Catalogue lists no organisation you manage. A manager of your organisation can create the
          Project, or make you a manager in the Catalogue.
        </p>
      </div>

      <template v-else>
        <!-- Step bar -->
        <nav aria-label="Steps" class="mb-5">
          <p class="mb-2 text-xs font-semibold text-muted-foreground sm:hidden">
            Step {{ step }} of {{ STEPS.length }} · <span class="text-foreground">{{ STEPS[step - 1].label }}</span>
          </p>
          <div class="relative h-1.5 overflow-hidden rounded-full bg-[#e5e7eb]" aria-hidden="true">
            <div
              class="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
              :style="{ width: `${progress}%` }"
            ></div>
          </div>
          <ol class="mt-2 grid grid-cols-3 gap-2">
            <li v-for="s in STEPS" :key="s.n" class="min-w-0">
              <button
                type="button"
                class="group flex w-full min-w-0 items-center gap-2 rounded-lg px-1.5 py-1.5 text-left disabled:cursor-default"
                :class="s.n !== step && s.n <= furthest ? 'hover:bg-primary/[0.06]' : ''"
                :disabled="s.n > furthest"
                :aria-current="s.n === step ? 'step' : undefined"
                @click="goTo(s.n)"
              >
                <span
                  class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-[1.5px] text-xs font-extrabold tabular-nums transition-colors"
                  :class="
                    s.n === step
                      ? 'border-primary bg-primary text-primary-foreground'
                      : s.n < furthest || (s.n === 2 && styleDone) || (s.n === 1 && step1Done)
                        ? 'border-primary bg-card text-primary'
                        : 'border-gray-300 bg-card text-muted-foreground'
                  "
                  aria-hidden="true"
                >
                  <Check v-if="s.n !== step && ((s.n === 1 && step1Done) || (s.n === 2 && styleDone))" class="h-3 w-3" :stroke-width="3.5" />
                  <template v-else>{{ s.n }}</template>
                </span>
                <span class="min-w-0">
                  <span
                    class="block truncate text-xs font-bold"
                    :class="s.n === step ? 'text-foreground' : s.n <= furthest ? 'text-primary' : 'text-muted-foreground'"
                  >
                    <span class="hidden sm:inline">{{ s.label }}</span><span class="sm:hidden">{{ s.short }}</span>
                  </span>
                  <span class="sr-only">
                    {{ s.n === step ? ", current step" : (s.n === 1 && step1Done) || (s.n === 2 && styleDone) ? ", done" : s.n > furthest ? ", not available yet" : "" }}
                  </span>
                </span>
              </button>
            </li>
          </ol>
        </nav>

        <!-- Step 1 -->
        <section v-if="step === 1" class="rounded-lg border bg-card px-6 py-6" aria-labelledby="step-1-title">
          <h2 id="step-1-title" ref="stepHeading" tabindex="-1" class="mb-1 text-lg font-extrabold focus:outline-none">Create the Project</h2>
          <p class="mb-5 text-sm text-muted-foreground">
            {{ created ? "The Project already exists. You can still change its name and summary." : "The Project is created in the UNICHE Catalogue as soon as you continue." }}
          </p>

          <form novalidate class="flex flex-col gap-4" aria-labelledby="step-1-title" @submit.prevent="submit">
            <div
              v-if="formError"
              role="alert"
              class="rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-3"
            >
              <strong class="block text-sm font-bold text-destructive">{{ formError.title }}</strong>
              <p class="mt-0.5 text-sm text-gray-700">{{ formError.detail }}</p>
              <p v-if="formError.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">
                Request id {{ formError.requestId }}
              </p>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="project-org" class="text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">
                Organisation
              </label>
              <span v-if="created" id="project-org" class="text-base font-semibold">{{ createdOrgName }}</span>
              <select
                v-else-if="manageableOrganisations.length > 1"
                id="project-org"
                v-model="orgId"
                class="w-full max-w-[28.75rem] rounded-lg border-[1.5px] bg-card px-3.5 py-3 text-base focus:border-primary focus:outline-none"
              >
                <option v-for="org in manageableOrganisations" :key="org.id" :value="org.id">{{ org.name }}</option>
              </select>
              <span v-else id="project-org" class="text-base font-semibold">{{ selectedOrgName }}</span>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="project-name" class="text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">
                Project name
              </label>
              <input
                id="project-name"
                v-model="name"
                type="text"
                autocomplete="off"
                placeholder="Cycladic Gallery Guide"
                :aria-invalid="!!nameError || !!slugError"
                :aria-describedby="[nameError ? 'project-name-error' : '', 'project-slug', 'project-slug-help'].filter(Boolean).join(' ')"
                class="w-full max-w-[28.75rem] rounded-lg border-[1.5px] px-3.5 py-3 text-base focus:border-primary focus:outline-none"
                :class="nameError || slugError ? 'border-destructive' : ''"
              />
              <span v-if="nameError" id="project-name-error" class="text-xs text-destructive">{{ nameError }}</span>
              <!-- The slug is made from the name and cannot be edited (DECISIONS.md D-073). -->
              <p id="project-slug" class="flex max-w-[28.75rem] flex-wrap items-baseline gap-x-2 text-xs">
                <span class="font-semibold text-gray-700">Slug</span>
                <span v-if="created" class="break-all font-mono lowercase text-foreground">{{ created.slug }}</span>
                <span v-else class="break-all font-mono lowercase" :class="slug ? 'text-foreground' : 'text-muted-foreground'">{{ slug || "made from the name" }}</span>
              </p>
              <span v-if="created" id="project-slug-help" class="sr-only">The slug stays as it was when the Project was created.</span>
              <span v-else-if="slugError" id="project-slug-help" class="text-xs text-destructive">{{ slugError }}</span>
              <span v-else id="project-slug-help" class="text-xs text-muted-foreground">
                Made from the name. It cannot be changed later: links and QR codes use it.
              </span>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="project-summary" class="text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">
                Short summary <span class="font-medium normal-case tracking-normal text-muted-foreground">(optional)</span>
              </label>
              <textarea
                id="project-summary"
                v-model="projectSummary"
                rows="3"
                :maxlength="SUMMARY_MAX"
                placeholder="An audio and kiosk guide to the Cycladic collection, for visitors of all ages."
                aria-describedby="project-summary-help project-summary-count"
                class="w-full max-w-[28.75rem] resize-y rounded-lg border-[1.5px] px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
              ></textarea>
              <div class="flex max-w-[28.75rem] items-start justify-between gap-4 text-xs">
                <span id="project-summary-help" class="text-muted-foreground">One or two sentences on what this Project is. You can change it later in Settings.</span>
                <span
                  id="project-summary-count"
                  class="shrink-0 tabular-nums"
                  :class="SUMMARY_MAX - projectSummary.length < 20 ? 'font-semibold text-[#855400]' : 'text-muted-foreground'"
                  aria-live="polite"
                >
                  {{ SUMMARY_MAX - projectSummary.length }} left
                </span>
              </div>
            </div>

            <div class="mt-2 flex flex-wrap items-center justify-end gap-3 border-t pt-5">
              <button
                type="submit"
                :disabled="submitting"
                class="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-xs font-bold uppercase tracking-[0.06em] text-primary-foreground hover:bg-[#3a1469] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <template v-if="created">{{ submitting ? "Saving…" : step1Dirty ? "Save and continue" : "Continue" }}</template>
                <template v-else>{{ submitting ? "Creating…" : "Create Project" }}</template>
                <ArrowRight v-if="!submitting" class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        <!-- Step 2 -->
        <section v-else-if="step === 2" class="rounded-lg border bg-card px-6 py-6" aria-labelledby="step-2-title">
          <h2 id="step-2-title" ref="stepHeading" tabindex="-1" class="mb-1 text-lg font-extrabold focus:outline-none">Pick a Template and a style</h2>
          <p class="mb-5 text-sm text-muted-foreground">The Template sets the content kinds and Categories; the style sets fonts, colours, and shapes.</p>

          <div v-if="templatesLoading" class="animate-skeleton grid grid-cols-[repeat(auto-fit,minmax(min(100%,14.375rem),1fr))] gap-2.5" aria-busy="true">
            <div v-for="n in 3" :key="n" class="h-[5.75rem] rounded-lg bg-[#e6e7eb]"></div>
            <span class="sr-only">Loading Templates</span>
          </div>

          <div v-else-if="templatesError" role="alert" class="rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-3">
            <strong class="block text-sm font-bold text-destructive">
              {{ templatesError.platformUnavailable ? "The UNICHE platform is not reachable" : "The Templates could not be loaded" }}
            </strong>
            <p v-if="templatesError.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ templatesError.requestId }}</p>
            <button type="button" class="mt-2 text-xs font-bold text-primary hover:underline" @click="loadTemplates">Try again</button>
          </div>

          <template v-else-if="template">
            <h3 id="template-label" class="mb-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">Template</h3>
            <div class="mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14.375rem),1fr))] gap-2.5" role="group" aria-labelledby="template-label">
              <button
                v-for="t in templates"
                :key="t.id"
                type="button"
                :aria-pressed="t.id === templateId"
                class="flex flex-col gap-1 rounded-lg border-[1.5px] px-4 py-3.5 text-left hover:border-primary"
                :class="t.id === templateId ? 'border-primary bg-primary/[0.05]' : 'border-gray-200 bg-card'"
                @click="chooseTemplate(t.id)"
              >
                <span class="flex items-baseline gap-1.5">
                  <span class="text-sm font-bold">{{ t.name }}</span>
                  <span class="font-mono text-2xs text-muted-foreground">v{{ t.version }}</span>
                </span>
                <span class="block text-xs leading-normal text-gray-700">{{ t.description }}</span>
                <span class="mt-0.5 block text-2xs font-bold uppercase tracking-[0.07em] text-muted-foreground">
                  {{ t.supportedSurfaces.join(", ") }}
                </span>
              </button>
            </div>

            <h3 id="style-label" class="mb-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">Style</h3>
            <div class="flex flex-wrap items-start gap-4">
              <div class="flex min-w-[min(100%,20rem)] flex-[1_1_20rem] flex-col gap-2.5">
                <!-- D-116: grouped by the kind of place, the groups that fit the Template first, each saying what it is for. -->
                <div class="flex flex-col gap-4" role="group" aria-labelledby="style-label">
                  <section v-for="g in styleGroups" :key="g.key" :aria-label="g.label">
                    <div class="mb-1.5 flex flex-wrap items-baseline gap-x-2">
                      <h4 class="text-sm font-bold">{{ g.label }}</h4>
                      <span class="text-xs text-muted-foreground">{{ g.hint }}</span>
                      <span v-if="g.fits" class="rounded-full bg-primary/10 px-2 py-0.5 text-2xs font-bold text-primary">Fits {{ template.name }}</span>
                    </div>
                    <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-2">
                      <button
                        v-for="p in g.presets"
                        :key="p.key"
                        type="button"
                        :aria-pressed="p.key === presetKey"
                        :aria-label="`${p.name}${p.suggested ? ', suggested' : ''}: ${guideOf(p).bestFor}. ${presetSummary(p)}`"
                        class="flex overflow-hidden rounded-lg border-[1.5px] bg-card p-0 text-left transition-colors hover:border-primary/60"
                        :class="p.key === presetKey ? 'border-primary shadow-[0_0_0_2.5px_rgba(76,29,139,0.16)]' : 'border-gray-200'"
                        @click="choosePreset(p.key)"
                      >
                        <span
                          class="flex w-[4.25rem] shrink-0 flex-col items-center justify-center gap-1.5 py-3"
                          :style="{ background: p.primaryColor }"
                          aria-hidden="true"
                        >
                          <span class="text-xl font-bold leading-none" :style="{ fontFamily: `'${fontFamily(p.headingFont)}', serif`, color: inkOn(p.primaryColor) }">Aa</span>
                          <span class="flex gap-0.5">
                            <span class="h-2.5 w-2.5 border border-black/10" :style="{ background: p.secondaryColor, borderRadius: p.cornerRadius === 'SHARP' ? '1px' : '999px' }"></span>
                            <span class="h-2.5 w-2.5 border border-black/10" :style="{ background: p.backgroundColor, borderRadius: p.cornerRadius === 'SHARP' ? '1px' : '999px' }"></span>
                            <span class="h-2.5 w-2.5 border border-black/10" :style="{ background: p.textColor, borderRadius: p.cornerRadius === 'SHARP' ? '1px' : '999px' }"></span>
                          </span>
                        </span>
                        <span class="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2.5" :class="p.key === presetKey ? 'bg-primary/[0.05]' : ''">
                          <span class="flex items-center gap-1.5">
                            <span class="text-sm font-bold leading-tight">{{ p.name }}</span>
                            <span v-if="p.key === presetKey" class="text-2xs font-extrabold uppercase tracking-[0.06em] text-primary">Selected</span>
                            <span v-else-if="p.suggested" class="text-2xs font-extrabold uppercase tracking-[0.06em] text-muted-foreground">Suggested</span>
                          </span>
                          <span class="text-xs font-semibold text-gray-800">{{ guideOf(p).bestFor }}</span>
                          <span class="text-2xs leading-snug text-muted-foreground">{{ presetSummary(p) }}</span>
                        </span>
                      </button>
                    </div>
                  </section>
                </div>
              </div>

              <!--
                D-117: the chosen style stays in view beside the list (pinned while it scrolls), so a choice low in the list
                shows at once, with what the style is for, its type, colours and shapes, and the Home Page in it.
              -->
              <figure
                v-if="preset"
                class="w-full flex-shrink-0 self-start rounded-xl border bg-card p-4 shadow-sm md:sticky md:top-4 md:w-[17.5rem]"
                aria-live="polite"
                aria-label="The chosen style"
              >
                <p class="text-2xs font-extrabold uppercase tracking-[0.1em] text-primary">Your style</p>
                <p class="mt-0.5 text-lg font-bold leading-tight">{{ preset.name }}</p>
                <p v-if="STYLE_GROUPS.find((g) => g.key === guideOf(preset!).group)" class="text-xs text-muted-foreground">
                  {{ STYLE_GROUPS.find((g) => g.key === guideOf(preset!).group)?.label }}
                </p>
                <p class="mt-2 text-sm font-semibold leading-snug">{{ guideOf(preset).bestFor }}</p>
                <p class="mt-0.5 text-xs leading-snug text-gray-700">{{ guideOf(preset).why }}</p>

                <div
                  class="mt-3 overflow-hidden border border-black/10 shadow-sm"
                  :style="{ background: preset.backgroundColor, borderRadius: RADIUS[preset.cornerRadius]?.card === '0px' ? '2px' : '12px', fontFamily: `'${fontFamily(preset.bodyFont)}', sans-serif` }"
                  aria-hidden="true"
                >
                  <div class="flex items-center gap-1.5 px-2.5 py-2" :style="{ background: preset.primaryColor, color: inkOn(preset.primaryColor) }">
                    <span class="min-w-0 flex-1 truncate text-xs font-bold" :style="{ fontFamily: `'${fontFamily(preset.headingFont)}', serif` }">
                      {{ created?.name || name || "Project name" }}
                    </span>
                    <span v-if="chosenLanguages.length > 1" class="rounded-full border border-current px-1.5 text-2xs font-bold">{{ defaultLanguage }} ▾</span>
                  </div>
                  <div class="flex flex-col p-2.5" :style="{ gap: DENSITY[preset.density]?.gap, color: preset.textColor }">
                    <span class="text-base font-bold leading-tight" :style="{ fontFamily: `'${fontFamily(preset.headingFont)}', serif` }">Welcome</span>
                    <span class="text-2xs leading-snug opacity-80">Start with the highlights, or let a route guide you.</span>
                    <span
                      v-for="label in ['Highlights', 'Plan your visit']"
                      :key="label"
                      class="block border border-black/10 text-xs font-semibold"
                      :style="{ borderRadius: RADIUS[preset.cornerRadius]?.card, padding: DENSITY[preset.density]?.pad, background: preset.backgroundColor, fontFamily: `'${fontFamily(preset.headingFont)}', serif` }"
                    >
                      {{ label }}
                    </span>
                    <span class="inline-block self-start rounded-full px-2.5 py-1 text-2xs font-bold" :style="{ background: preset.secondaryColor, color: inkOn(preset.secondaryColor) }">
                      Explore
                    </span>
                  </div>
                </div>

                <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
                  <dt class="text-muted-foreground">Headings</dt>
                  <dd class="truncate font-semibold" :style="{ fontFamily: `'${fontFamily(preset.headingFont)}', serif` }">{{ fontFamily(preset.headingFont) }}</dd>
                  <dt class="text-muted-foreground">Text</dt>
                  <dd class="truncate" :style="{ fontFamily: `'${fontFamily(preset.bodyFont)}', sans-serif` }">{{ fontFamily(preset.bodyFont) }}</dd>
                  <dt class="text-muted-foreground">Colours</dt>
                  <dd class="flex flex-wrap gap-1.5">
                    <span
                      v-for="c in [['Main', preset.primaryColor], ['Accent', preset.secondaryColor], ['Background', preset.backgroundColor], ['Text', preset.textColor]]"
                      :key="c[0]"
                      class="inline-flex items-center gap-1"
                      :title="`${c[0]} ${c[1]}`"
                    >
                      <span class="h-3.5 w-3.5 rounded-full border border-black/15" :style="{ background: c[1] }" aria-hidden="true"></span>
                      <span class="text-2xs text-muted-foreground">{{ c[0] }}</span>
                    </span>
                  </dd>
                  <dt class="text-muted-foreground">Shape</dt>
                  <dd>{{ RADIUS[preset.cornerRadius]?.label ?? preset.cornerRadius }} corners · {{ DENSITY[preset.density]?.label ?? preset.density }} spacing</dd>
                  <dt class="text-muted-foreground">Surfaces</dt>
                  <dd>{{ surfacesToSend.length ? surfacesToSend.map((s) => s.charAt(0) + s.slice(1).toLowerCase()).join(", ") : "None yet" }}</dd>
                </dl>
                <figcaption class="mt-2 text-2xs leading-snug text-muted-foreground">
                  The Home Page before any content. Colours, fonts and the menu can be changed later in App settings.
                </figcaption>
              </figure>
            </div>
          </template>

          <div class="mt-6 flex flex-wrap items-center gap-3 border-t pt-5">
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-full border-[1.5px] bg-card px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-gray-700 hover:border-primary hover:text-primary"
              @click="back"
            >
              <ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" /> Back
            </button>
            <span class="min-w-0 flex-1 text-xs text-muted-foreground">
              <span v-if="template && preset" class="hidden sm:inline">{{ template.name }} in {{ preset.name }}</span>
            </span>
            <button
              type="button"
              :disabled="!template || !preset"
              class="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-xs font-bold uppercase tracking-[0.06em] text-primary-foreground hover:bg-[#3a1469] disabled:cursor-not-allowed disabled:opacity-60"
              @click="confirmStyle"
            >
              Continue <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        <!-- Step 3 -->
        <section v-else class="rounded-lg border bg-card px-6 py-6" aria-labelledby="step-3-title">
          <h2 id="step-3-title" ref="stepHeading" tabindex="-1" class="mb-1 text-lg font-extrabold focus:outline-none">Languages and surfaces</h2>
          <p class="mb-5 text-sm text-muted-foreground">Which languages the content is written in, and where visitors use the app.</p>

          <div
            v-if="initErrors"
            role="alert"
            class="mb-4 rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-3"
          >
            <strong class="block text-sm font-bold text-destructive">{{ initErrors.title }}</strong>
            <ul class="mt-1 list-disc pl-5 text-sm text-gray-700">
              <li v-for="item in initErrors.items" :key="item">{{ item }}</li>
            </ul>
            <p v-if="initErrors.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ initErrors.requestId }}</p>
          </div>

          <div class="mb-5 grid gap-6 md:grid-cols-2">
            <div>
              <h3 class="mb-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">Languages</h3>
              <ul class="flex flex-col gap-1.5">
                <li
                  v-for="l in chosenLanguages"
                  :key="l.languageCode"
                  class="flex items-center gap-2 rounded-lg border px-3 py-2"
                >
                  <span class="min-w-0 flex-1 text-sm font-semibold" :lang="l.languageCode" :dir="l.direction === 'RTL' ? 'rtl' : undefined">{{ l.displayName }}</span>
                  <span
                    v-if="l.languageCode === defaultLanguage"
                    class="rounded-full bg-primary/[0.1] px-2 py-0.5 text-2xs font-extrabold uppercase tracking-[0.07em] text-primary"
                  >
                    Default
                  </span>
                  <button
                    v-else
                    type="button"
                    class="text-xs font-bold text-primary hover:underline"
                    :aria-label="`Make ${l.displayName} the default language`"
                    @click="makeDefault(l.languageCode)"
                  >
                    Make default
                  </button>
                  <button
                    type="button"
                    class="text-xs font-bold text-muted-foreground hover:text-destructive"
                    :aria-label="`Remove ${l.displayName}`"
                    @click="removeLanguage(l.languageCode)"
                  >
                    ✕
                  </button>
                </li>
              </ul>
              <div class="mt-2 flex gap-2">
                <label for="add-language" class="sr-only">Add a language</label>
                <select id="add-language" v-model="addLanguageCode" class="min-w-0 flex-1 rounded-lg border-[1.5px] bg-card px-2.5 py-2 text-sm">
                  <option value="">Add a language…</option>
                  <option v-for="k in addableLanguages" :key="k.code" :value="k.code">{{ k.displayName }} ({{ k.englishName }})</option>
                </select>
                <button
                  type="button"
                  :disabled="!addLanguageCode"
                  class="rounded-full border px-3.5 text-xs font-bold uppercase tracking-[0.06em] text-primary disabled:opacity-50"
                  @click="addLanguage"
                >
                  Add
                </button>
              </div>
              <p class="mt-1.5 text-xs text-muted-foreground">The default language is the one every text needs before content can go live.</p>
            </div>

            <div v-if="template">
              <h3 class="mb-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-gray-700">Surfaces</h3>
              <ul class="flex flex-col gap-1.5">
                <li
                  v-for="s in template.supportedSurfaces"
                  :key="s"
                  class="flex items-center gap-3 rounded-lg border px-3 py-2"
                  :class="chosenSurfaces.has(s) ? 'bg-primary/[0.05]' : 'bg-muted'"
                >
                  <span class="min-w-0 flex-1">
                    <span :id="`surface-${s}`" class="block text-sm font-bold">{{ SURFACE_COPY[s].label }}</span>
                    <span class="block text-xs text-muted-foreground">{{ SURFACE_COPY[s].note }}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="chosenSurfaces.has(s)"
                    :aria-labelledby="`surface-${s}`"
                    class="relative inline-block h-5 w-9 flex-shrink-0 rounded-full transition-colors"
                    :class="chosenSurfaces.has(s) ? 'bg-primary' : 'bg-gray-400'"
                    @click="toggleSurface(s)"
                  >
                    <span class="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all" :class="chosenSurfaces.has(s) ? 'left-4' : 'left-0.5'"></span>
                  </button>
                </li>
              </ul>
              <p class="mt-1.5 text-xs text-muted-foreground">{{ template.name }} supports {{ template.supportedSurfaces.map((s) => SURFACE_COPY[s].label).join(", ") }}.</p>
            </div>
          </div>

          <p class="rounded-lg bg-muted px-3 py-2 text-xs text-gray-700">{{ summary }}</p>
          <p class="mt-2 text-xs text-muted-foreground">
            Initialization adds the Template's Categories and the {{ preset?.name }} style; the Application starts in DRAFT.
          </p>

          <div class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <button
              type="button"
              :disabled="initializing"
              class="inline-flex items-center gap-2 rounded-full border-[1.5px] bg-card px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-gray-700 hover:border-primary hover:text-primary disabled:opacity-60"
              @click="back"
            >
              <ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" /> Back
            </button>
            <button
              type="button"
              :disabled="initializing || !template"
              class="rounded-full bg-primary px-6 py-3 text-xs font-bold uppercase tracking-[0.06em] text-primary-foreground hover:bg-[#3a1469] disabled:cursor-not-allowed disabled:opacity-60"
              @click="initialize"
            >
              {{ initializing ? "Initializing…" : "Initialize" }}
            </button>
          </div>
        </section>
      </template>
    </div>
  </main>
</template>
