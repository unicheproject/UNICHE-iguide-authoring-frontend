<script setup lang="ts">
/*
 * Create a Project (`12` §4): 1. create it in the Catalogue; 2. pick a Template version;
 * 3. the style, then `POST /initialize` with the Template's languages and surfaces (changed later in App settings). Creation and initialization are separate systems, so a
 * Project created but not initialized reopens here at step 2 ("resume initialization", `?resume=<id>`) with the
 * values it already has (DECISIONS.md D-045, backend D-040).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowLeft, ArrowRight, X } from "lucide-vue-next";
import { ApiError } from "@/platform/api";
import { createProject, fetchProject, SUMMARY_MAX, updateProject, type Project } from "@/platform/catalogue";
import { fetchProjectLanguages, type TextDirection } from "@/platform/languages";
import { fetchSurfaces, type SurfaceName } from "@/platform/surfaces";
import { fetchTemplates, initializeProject, loadFonts, type ApplicationTemplate, type StylePreset } from "@/platform/templates";
import { groupsForTemplate, STYLE_GROUPS, STYLE_GUIDE, type StyleGroup, type StyleGuide } from "@/workspace/styleGuide";
import StyleChoiceCard from "@/components/create-project/StyleChoiceCard.vue";
import StylePreviewDevice from "@/components/create-project/StylePreviewDevice.vue";
import TemplateChoiceCard from "@/components/create-project/TemplateChoiceCard.vue";
import { templateGuide } from "@/components/create-project/templateGuide";
import AppDialog from "@/components/AppDialog.vue";
import { cornersLabel, spacingLabel } from "@/components/create-project/styleScales";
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
const templateDone = ref(false);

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
    if (!template.value && sortedTemplates.value.length) chooseTemplate(sortedTemplates.value[0].id);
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

/** What a preset is for (D-116); a preset the guide does not know falls back to its own description. */
function guideOf(p: StylePreset): StyleGuide {
  return STYLE_GUIDE[p.key] ?? { group: "OTHER" as StyleGroup, bestFor: p.description, why: p.description };
}

/** The filter chips over the styles: All, then each kind of place that has presets in this Template. */
const styleFilter = ref<StyleGroup | "ALL">("ALL");
const styleChips = computed(() => {
  const present = new Set((template.value?.stylePresets ?? []).map((p) => guideOf(p).group));
  return [
    { key: "ALL" as const, label: "All" },
    ...STYLE_GROUPS.filter((g) => present.has(g.key)).map((g) => ({ key: g.key, label: g.short })),
  ];
});
/** The styles shown: the kinds of place that fit the Template first (D-116), then by the chosen chip. */
const visiblePresets = computed(() => {
  const t = template.value;
  if (!t) return [];
  const order = groupsForTemplate(t.key);
  const rank = (p: StylePreset) => {
    const i = order.indexOf(guideOf(p).group);
    return i < 0 ? order.length : i;
  };
  return [...t.stylePresets]
    .sort((a, b) => rank(a) - rank(b))
    .filter((p) => styleFilter.value === "ALL" || guideOf(p).group === styleFilter.value);
});

function presetDescription(p: StylePreset): string {
  return `${guideOf(p).why} ${fontFamily(p.headingFont)} and ${fontFamily(p.bodyFont)}, ${cornersLabel(p).toLowerCase()}, ${spacingLabel(p).toLowerCase()}.`;
}

/** The Templates in the order of the owner design (2026-12-18): museum or site, open area, area with sites. */
const sortedTemplates = computed(() => [...templates.value].sort((a, b) => templateGuide(a).order - templateGuide(b).order));
/** The Template whose "See examples" dialog is open. */
const examplesOf = ref<ApplicationTemplate | null>(null);
const examplesGuide = computed(() => (examplesOf.value ? templateGuide(examplesOf.value) : null));
function chooseFromExamples() {
  if (examplesOf.value) chooseTemplate(examplesOf.value.id);
  examplesOf.value = null;
}

// Step 3 -----------------------------------------------------------------------------------------------

const chosenLanguages = ref<{ languageCode: string; displayName: string; direction: TextDirection }[]>([]);
const defaultLanguage = ref("");
const languagesTouched = ref(false);
const chosenSurfaces = ref(new Set<SurfaceName>());
const surfacesTouched = ref(false);
/** The surface the style preview shows: the phone when the Template runs there, else its first surface. */
const previewSurface = ref<SurfaceName>("MOBILE");
const previewSurfaces = computed(() => template.value?.supportedSurfaces ?? []);
watch(previewSurfaces, (list) => {
  if (list.length && !list.includes(previewSurface.value)) previewSurface.value = list.includes("MOBILE") ? "MOBILE" : list[0];
});
/** The language button of the preview, shown only when the Project has more than one language. */
const previewLanguage = computed(() =>
  chosenLanguages.value.length > 1 ? (chosenLanguages.value.find((l) => l.languageCode !== defaultLanguage.value)?.languageCode ?? "") : "",
);

const SURFACE_COPY: Record<SurfaceName, { label: string; note: string }> = {
  WEB: { label: "Web", note: "Browser app, at the organisation's web address" },
  MOBILE: { label: "Mobile", note: "Installable app with beacons and offline use" },
  KIOSK: { label: "Kiosk", note: "A fixed screen in the venue" },
};

/** The surfaces sent: those chosen among the Template's, in its order. */
const surfacesToSend = computed(() => (template.value?.supportedSurfaces ?? []).filter((s) => chosenSurfaces.value.has(s)));

const initializing = ref(false);
const initErrors = ref<{ title: string; items: string[]; requestId: string | null } | null>(null);

function localProblems(): string[] {
  const problems: string[] = [];
  if (!chosenLanguages.value.length) problems.push("Languages: the Template proposes none, so the Project cannot be set up with it.");
  if (!surfacesToSend.value.length) {
    problems.push("Surfaces: the Template runs on none; choose another Template.");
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
    initErrors.value = { title: "The Project cannot be created yet", items: problems, requestId: null };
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
const step3Open = computed(() => step1Done.value && templateDone.value);

// Stepper (DECISIONS.md D-071) ------------------------------------------------------------------------------
// One step on screen at a time. Forward only through each step's primary action; back to any step already reached.
// Step 1 cannot be undone once the Catalogue created the Project, so going back to it shows the Project read-only.

type StepNumber = 1 | 2 | 3;
const STEPS: { n: StepNumber; label: string; short: string }[] = [
  { n: 1, label: "Create the Project", short: "Project" },
  { n: 2, label: "How visitors explore it", short: "Template" },
  { n: 3, label: "How the app looks", short: "Style" },
];
const step = ref<StepNumber>(1);
/** The step segments show once the form is on screen, not over a loading or refusal state. */
const showSteps = computed(
  () => !resuming.value && !resumeError.value && (!!created.value || (canCreateProjects.value && projectsState.status !== "loading" && projectsState.status !== "idle")),
);
/** The furthest step the author may open: step 2 once the Project exists, step 3 once the Template is confirmed. */
const furthest = computed<StepNumber>(() => (step3Open.value ? 3 : step1Done.value ? 2 : 1));
const stepHeading = ref<HTMLElement | null>(null);

function goTo(n: StepNumber) {
  if (n > furthest.value || n === step.value) return;
  step.value = n;
}
function back() {
  if (step.value > 1) step.value = (step.value - 1) as StepNumber;
}
function confirmTemplate() {
  templateDone.value = true;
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
  <!-- No bottom padding here: the sheet foot pins to the very bottom edge; the room under the sheet is its margin. -->
  <main class="min-w-0 flex-1 overflow-y-auto px-3 pt-4 md:px-7 md:pt-6">
    <!-- One sheet holds the whole flow; the page around it stays the plain canvas (`12` §4: a full page, closed with Close). -->
    <div class="mx-auto mb-8 flex w-full max-w-[68rem] flex-col rounded-2xl border border-[#e3e1ea] bg-card shadow-[0_12px_40px_-18px_rgba(39,16,74,0.28)]">
      <!-- Sheet head: the title, where the author is, and Close. -->
      <div class="flex items-start gap-4 px-5 pb-0.5 pt-4 md:px-7 md:pt-5">
        <div class="min-w-0 flex-1">
          <h1 class="text-xs font-semibold text-foreground">
            Create a Project<template v-if="showSteps"><span aria-hidden="true"> · </span>Step {{ step }} of {{ STEPS.length }}</template>
          </h1>
          <!-- D-071 in the sheet's compact form: one segment per step, each opening a step already reached. -->
          <nav v-if="showSteps" aria-label="Steps" class="mt-1.5">
            <ol class="grid w-full max-w-[12rem] grid-cols-3 gap-1.5">
              <li v-for="s in STEPS" :key="s.n">
                <button
                  type="button"
                  class="group block w-full py-1.5 disabled:cursor-default"
                  :disabled="s.n > furthest"
                  :aria-current="s.n === step ? 'step' : undefined"
                  :title="s.label"
                  @click="goTo(s.n)"
                >
                  <span
                    class="block h-1 rounded-full transition-colors duration-300 motion-reduce:transition-none"
                    :class="
                      s.n <= step
                        ? 'bg-primary'
                        : s.n <= furthest
                          ? 'bg-primary/35 group-hover:bg-primary/60'
                          : 'bg-[#e5e3ec]'
                    "
                    aria-hidden="true"
                  ></span>
                  <span class="sr-only">
                    {{ s.label }}{{ s.n === step ? ", current step" : (s.n === 1 && step1Done) || (s.n === 2 && templateDone) ? ", done" : s.n > furthest ? ", not available yet" : "" }}
                  </span>
                </button>
              </li>
            </ol>
          </nav>
        </div>
        <button
          type="button"
          class="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          aria-label="Close"
          @click="close"
        >
          <X class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div
        v-if="resuming || (!created && (projectsState.status === 'loading' || projectsState.status === 'idle'))"
        class="animate-skeleton px-5 pb-8 pt-5 md:px-8"
        aria-busy="true"
      >
        <div class="mb-4 h-7 w-2/5 rounded bg-[#dcdde2]"></div>
        <div class="h-12 w-full max-w-[32rem] rounded-lg bg-[#e6e7eb]"></div>
        <span class="sr-only">{{ resuming ? "Loading the Project" : "Loading your organisations" }}</span>
      </div>

      <div v-else-if="resumeError" role="alert" class="mx-5 mb-8 mt-5 rounded-lg border border-destructive/40 bg-destructive/[0.04] px-4 py-4 md:mx-8">
        <strong class="block text-sm font-bold text-destructive">
          {{ resumeError.status === 404 ? "This Project is not available" : "The Project could not be loaded" }}
        </strong>
        <p class="mt-1 text-sm text-gray-700">
          {{ resumeError.status === 404 ? "It no longer exists in the UNICHE Catalogue, or you are no longer a member of it." : resumeError.message }}
        </p>
        <p v-if="resumeError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ resumeError.requestId }}</p>
      </div>

      <div v-else-if="!created && !canCreateProjects" role="alert" class="mx-5 mb-8 mt-5 rounded-lg border border-[#855400]/40 bg-[#855400]/[0.05] px-4 py-4 md:mx-8">
        <strong class="block text-sm font-bold">You cannot create Projects</strong>
        <p class="mt-1 text-sm text-gray-700">
          The UNICHE Catalogue lists no organisation you manage. A manager of your organisation can create the
          Project, or make you a manager in the Catalogue.
        </p>
      </div>

      <template v-else>
        <!-- Step 1 -->
        <section v-if="step === 1" class="px-5 pb-5 pt-3 md:px-7" aria-labelledby="step-1-title">
          <h2 id="step-1-title" ref="stepHeading" tabindex="-1" class="step-title">Name your Project</h2>
          <p class="step-lead">
            {{ created ? "The Project already exists. You can still change its name and summary." : "It is created in the UNICHE Catalogue as soon as you continue." }}
          </p>

          <form id="step-1-form" novalidate class="mt-5 flex max-w-[30rem] flex-col gap-4" aria-labelledby="step-1-title" @submit.prevent="submit">
            <div v-if="formError" role="alert" class="rounded-lg border border-destructive/40 bg-destructive/[0.04] px-4 py-3">
              <strong class="block text-sm font-bold text-destructive">{{ formError.title }}</strong>
              <p class="mt-0.5 text-sm text-gray-700">{{ formError.detail }}</p>
              <p v-if="formError.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ formError.requestId }}</p>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="project-name" class="field-label">Project name</label>
              <input
                id="project-name"
                v-model="name"
                type="text"
                autocomplete="off"
                placeholder="Cycladic Gallery Guide"
                :aria-invalid="!!nameError || !!slugError"
                :aria-describedby="[nameError ? 'project-name-error' : '', 'project-slug', 'project-slug-help'].filter(Boolean).join(' ')"
                class="w-full rounded-lg border-[1.5px] px-3.5 py-2.5 text-base font-semibold placeholder:font-normal placeholder:text-[#9a9eaa] focus:border-primary focus:outline-none"
                :class="nameError || slugError ? 'border-destructive' : 'border-[#d9d7e0]'"
              />
              <span v-if="nameError" id="project-name-error" class="text-xs text-destructive">{{ nameError }}</span>
              <!-- The slug is made from the name and cannot be edited (DECISIONS.md D-073). -->
              <p id="project-slug" class="flex flex-wrap items-baseline gap-x-2 text-xs">
                <span class="font-semibold text-gray-700">Slug</span>
                <span v-if="created" class="break-all font-mono lowercase text-foreground">{{ created.slug }}</span>
                <span v-else class="break-all font-mono lowercase" :class="slug ? 'text-foreground' : 'text-muted-foreground'">{{ slug || "made from the name" }}</span>
              </p>
              <span v-if="created" id="project-slug-help" class="sr-only">The slug stays as it was when the Project was created.</span>
              <span v-else-if="slugError" id="project-slug-help" class="text-xs text-destructive">{{ slugError }}</span>
              <span v-else id="project-slug-help" class="text-xs text-muted-foreground">Made from the name. It cannot be changed later: links and QR codes use it.</span>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="project-org" class="field-label">Organisation</label>
              <span v-if="created" id="project-org" class="text-sm font-semibold">{{ createdOrgName }}</span>
              <select
                v-else-if="manageableOrganisations.length > 1"
                id="project-org"
                v-model="orgId"
                class="w-full rounded-lg border-[1.5px] border-[#d9d7e0] bg-card px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
              >
                <option v-for="org in manageableOrganisations" :key="org.id" :value="org.id">{{ org.name }}</option>
              </select>
              <span v-else id="project-org" class="text-sm font-semibold">{{ selectedOrgName }}</span>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="project-summary" class="field-label">
                Short summary <span class="font-medium text-muted-foreground">(optional)</span>
              </label>
              <textarea
                id="project-summary"
                v-model="projectSummary"
                rows="3"
                :maxlength="SUMMARY_MAX"
                placeholder="An audio and kiosk guide to the Cycladic collection, for visitors of all ages."
                aria-describedby="project-summary-help project-summary-count"
                class="w-full resize-y rounded-lg border-[1.5px] border-[#d9d7e0] px-4 py-2.5 text-sm placeholder:text-[#9a9eaa] focus:border-primary focus:outline-none"
              ></textarea>
              <div class="flex items-start justify-between gap-4 text-xs">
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
          </form>
        </section>

        <!-- Step 2 -->
        <section v-else-if="step === 2" class="px-5 pb-5 pt-3 md:px-7" aria-labelledby="step-2-title">
          <div v-if="templatesLoading" class="animate-skeleton" aria-busy="true">
            <div class="mb-5 h-7 w-2/5 rounded bg-[#dcdde2]"></div>
            <div class="grid gap-3 md:grid-cols-3">
              <div v-for="n in 3" :key="n" class="h-[12rem] rounded-xl bg-[#e6e7eb]"></div>
            </div>
            <span class="sr-only">Loading Templates</span>
          </div>

          <template v-else>
            <h2 id="step-2-title" ref="stepHeading" tabindex="-1" class="step-title">How will visitors explore it?</h2>
            <p class="step-lead">
              The Template sets how visitors find their way: exhibit by exhibit, across a map, or both. It cannot be
              changed after initialization.
            </p>

            <div v-if="templatesError" role="alert" class="mt-5 rounded-lg border border-destructive/40 bg-destructive/[0.04] px-4 py-3">
              <strong class="block text-sm font-bold text-destructive">
                {{ templatesError.platformUnavailable ? "The UNICHE platform is not reachable" : "The Templates could not be loaded" }}
              </strong>
              <p v-if="templatesError.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ templatesError.requestId }}</p>
              <button type="button" class="mt-2 text-xs font-bold text-primary hover:opacity-75" @click="loadTemplates">Try again</button>
            </div>

            <div v-else-if="template" class="mt-4 grid gap-3 md:grid-cols-3" role="radiogroup" aria-labelledby="step-2-title">
              <TemplateChoiceCard
                v-for="t in sortedTemplates"
                :key="t.id"
                :template="t"
                :selected="t.id === templateId"
                @choose="chooseTemplate(t.id)"
                @examples="examplesOf = t"
              />
            </div>
          </template>

          <AppDialog
            v-if="examplesOf && examplesGuide"
            :title="examplesGuide.name"
            eyebrow="Examples"
            close-button
            width="27rem"
            @close="examplesOf = null"
          >
            <ul class="flex flex-col gap-2 pb-1">
              <li v-for="e in examplesGuide.examples" :key="e" class="flex items-center gap-2.5 rounded-lg bg-[#f4f3f7] px-3 py-2 text-xs text-foreground">
                <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"></span>{{ e }}
              </li>
            </ul>
            <template #actions>
              <button type="button" class="btn-secondary" @click="examplesOf = null">Close</button>
              <button type="button" class="btn-primary" @click="chooseFromExamples">Choose {{ examplesGuide.name }}</button>
            </template>
          </AppDialog>
        </section>

        <!-- Step 3 (owner design 2026-12-18): the styles on the left, the Home Page in the chosen one on the right. -->
        <section v-else class="px-5 pb-5 pt-3 md:px-7" aria-labelledby="step-3-title">
          <h2 id="step-3-title" ref="stepHeading" tabindex="-1" class="step-title">How should the app look?</h2>
          <p class="step-lead">
            Pick the style closest to your place. The preview shows the Home Page in that style; colours, fonts and menus
            can be changed later in App settings.
          </p>

          <div v-if="initErrors" role="alert" class="mt-4 rounded-lg border border-destructive/40 bg-destructive/[0.04] px-4 py-3">
            <strong class="block text-sm font-bold text-destructive">{{ initErrors.title }}</strong>
            <ul class="mt-1 list-disc pl-5 text-sm text-gray-700">
              <li v-for="item in initErrors.items" :key="item">{{ item }}</li>
            </ul>
            <p v-if="initErrors.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ initErrors.requestId }}</p>
          </div>

          <div v-if="template" class="mt-4 flex flex-col gap-5 lg:flex-row lg:items-start">
            <div class="min-w-0 flex-1">
              <p id="style-title" class="text-sm font-bold">
                Style <span class="ml-1 text-2xs font-medium text-muted-foreground">Colours, fonts and shapes that go together</span>
              </p>
              <div class="-mx-1 mt-2 flex max-w-full gap-1.5 overflow-x-auto px-1 py-1" role="group" aria-label="Show styles for">
                <button
                  v-for="c in styleChips"
                  :key="c.key"
                  type="button"
                  :aria-pressed="styleFilter === c.key"
                  class="whitespace-nowrap rounded-full border px-3 py-1 text-2xs font-bold transition-colors"
                  :class="styleFilter === c.key ? 'border-foreground bg-foreground text-background' : 'border-[#dedce5] bg-card text-gray-700 hover:border-foreground/40'"
                  @click="styleFilter = c.key"
                >
                  {{ c.label }}
                </button>
              </div>
              <div class="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4" role="group" aria-label="How should the app look?">
                <StyleChoiceCard
                  v-for="p in visiblePresets"
                  :key="p.key"
                  :preset="p"
                  :selected="p.key === presetKey"
                  :best-for="guideOf(p).bestFor"
                  :description="presetDescription(p)"
                  :heading-family="fontFamily(p.headingFont)"
                  @choose="choosePreset(p.key)"
                />
              </div>
              <p v-if="preset && !visiblePresets.some((p) => p.key === presetKey)" class="mt-3 text-xs text-muted-foreground">
                Your choice, {{ preset.name }}, is under
                <button type="button" class="font-bold text-primary hover:opacity-75" @click="styleFilter = 'ALL'">All</button>.
              </p>
            </div>

            <aside v-if="preset" class="flex w-full flex-col rounded-xl bg-[#f4f3f7] p-3 lg:w-[17.5rem] lg:flex-none" aria-labelledby="preview-title">
              <div class="flex items-center justify-between gap-2">
                <p id="preview-title" class="text-xs font-bold">Preview</p>
                <div v-if="previewSurfaces.length > 1" role="group" aria-label="Preview on" class="flex rounded-lg bg-card p-0.5">
                  <button
                    v-for="s in previewSurfaces"
                    :key="s"
                    type="button"
                    :aria-pressed="previewSurface === s"
                    class="rounded-md px-2.5 py-1 text-2xs font-bold transition-colors"
                    :class="previewSurface === s ? 'bg-foreground text-background' : 'text-gray-700 hover:text-primary'"
                    @click="previewSurface = s"
                  >
                    {{ SURFACE_COPY[s].label }}
                  </button>
                </div>
              </div>
              <div class="mt-3 flex h-[20rem] items-center justify-center">
                <StylePreviewDevice
                  :preset="preset"
                  :surface="previewSurface"
                  :heading-family="fontFamily(preset.headingFont)"
                  :body-family="fontFamily(preset.bodyFont)"
                  :project-name="created?.name || name || 'Your Project'"
                  :search="template.capabilities.includes('SEARCH')"
                  :language-code="previewLanguage"
                />
              </div>
              <p class="mt-3 text-2xs leading-snug text-muted-foreground">
                The language switcher shows only when the app has more than one language. Search and feedback show only
                while those features are on.
              </p>
            </aside>
          </div>
        </section>

        <!-- Sheet foot: Back, what is chosen so far, and the step's one primary action. Pinned while the step scrolls. -->
        <div class="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-[#eceaf1] bg-card px-5 py-2.5 shadow-[0_-8px_20px_-14px_rgba(39,16,74,0.35)] md:px-7">
          <p class="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            <template v-if="step === 2 && template">Selected: <span class="font-semibold text-foreground">{{ templateGuide(template).name }}</span></template>
            <template v-else-if="step === 3 && preset">Style: <span class="font-semibold text-foreground">{{ preset.name }}</span></template>
          </p>
          <button v-if="step > 1" type="button" class="btn-secondary" :disabled="initializing" @click="back">
            <ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" /> Back
          </button>
          <button v-if="step === 1" type="submit" form="step-1-form" :disabled="submitting" class="btn-primary">
            <template v-if="created">{{ submitting ? "Saving…" : step1Dirty ? "Save and continue" : "Continue" }}</template>
            <template v-else>{{ submitting ? "Creating…" : "Create Project" }}</template>
            <ArrowRight v-if="!submitting" class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button v-else-if="step === 2" type="button" :disabled="!template" class="btn-primary" @click="confirmTemplate">
            Continue <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button v-else type="button" :disabled="initializing || !template || !preset" class="btn-primary" @click="initialize">
            {{ initializing ? "Creating…" : "Create project" }}
          </button>
        </div>
      </template>
    </div>
  </main>
</template>

<style scoped>
.step-title {
  @apply text-[1.375rem] font-extrabold leading-tight tracking-[-0.02em] text-foreground focus:outline-none md:text-[1.5rem];
}
.step-lead {
  @apply mt-1 max-w-[40rem] text-[0.8125rem] text-muted-foreground;
}
.btn-primary {
  @apply inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-[0.8125rem] font-bold text-primary-foreground hover:bg-[#3a1469] disabled:cursor-not-allowed disabled:opacity-60;
}
.btn-secondary {
  @apply inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#d9d7e0] bg-card px-4 py-1.5 text-[0.8125rem] font-bold text-gray-700 hover:border-primary hover:text-primary disabled:opacity-60;
}
</style>
