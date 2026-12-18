<script setup lang="ts">
/*
 * App settings → Features (`12` §3 App settings, `03` §2 `featureConfiguration`; DECISIONS.md D-126): one switch per
 * capability the Project's Template declares; the capabilities it does not declare are listed greyed with the
 * reason, never hidden (`12` §3). Switching one off removes its content, Page Components and menu items from what
 * visitors get, and readiness warns about what still points at it (`03` §2), so the row says so before Save. One
 * explicit Save (`PUT /projects/{id}/settings`), which keeps the timezone as it is. Layout follows the prototype.
 */
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { onBeforeRouteLeave } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import SectionTabs from "@/components/SectionTabs.vue";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/platform/api";
import { fetchSettings, updateSettings, type Capability, type ProjectSettings } from "@/platform/settings";
import { askConfirm } from "@/stores/confirm";
import { showToast } from "@/stores/toast";
import { useCurrentProject } from "@/workspace/currentProject";
import { CAPABILITY_NAMES, forgetProjectSettings } from "@/workspace/projectSettings";
import { findSection } from "@/workspace/sections";

const section = findSection("features")!;
const project = useCurrentProject();
const projectId = computed(() => project.value.id);

/** Every capability, in the order of `03` §2, with what visitors get from it. */
const HINTS: Record<Capability, string> = {
  PAGES: "Pages built in the Page builder, with their sections.",
  POI_EXPLORATION: "Points of Interest in lists, on maps and on their own screens.",
  ROUTES: "Routes visitors follow stop by stop.",
  GUIDES: "Guides: reading pieces, products, businesses and archive items.",
  MAPS: "Geographic maps with Places and Points of Interest on them.",
  FLOOR_PLANS: "Indoor floor plans with Points of Interest placed on them.",
  EVENTS: "Events with dates, and their lists on Pages.",
  SEARCH: "Search across Places, Points of Interest, Routes and Guides.",
  OFFLINE_CONTENT: "Content kept on the device for use without a connection (Mobile).",
  LOCATION_TRIGGERS: "Content suggested near a place or a Bluetooth beacon (Mobile).",
  QR_TRIGGERS: "QR codes in the venue that open their content.",
  FEEDBACK: "Visitors send ratings and comments; they go to VIBE, never to iGuide.",
  CHATBOT: "A chat assistant that answers from the Project's content.",
};
const ORDER = Object.keys(HINTS) as Capability[];

const settings = ref<ProjectSettings | null>(null);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
const notInitialized = ref(false);
const saving = ref(false);
const saveError = ref<ApiError | null>(null);

const form = reactive<Partial<Record<Capability, boolean>>>({});
const snapshot = ref("");
const serialize = () => JSON.stringify(ORDER.map((c) => form[c] ?? null));
const dirty = computed(() => snapshot.value !== "" && serialize() !== snapshot.value);

const offered = (c: Capability) => !!settings.value?.capabilities.includes(c);
/** Stored state: on unless switched off (the Content screens read it the same way, `capabilityOff`). */
const storedOn = (c: Capability) => settings.value?.featureConfiguration[c] !== false;

function reset(s: ProjectSettings) {
  settings.value = s;
  for (const c of ORDER) form[c] = s.capabilities.includes(c) ? s.featureConfiguration[c] !== false : false;
  snapshot.value = serialize();
}

let controller: AbortController | null = null;
async function load() {
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  loadError.value = null;
  notInitialized.value = false;
  try {
    reset(await fetchSettings(projectId.value, controller.signal));
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "PROJECT_NOT_INITIALIZED") notInitialized.value = true;
    else loadError.value = e;
  } finally {
    loading.value = false;
  }
}
watch(projectId, load, { immediate: true });
onBeforeUnmount(() => controller?.abort());

const rows = computed(() => [...ORDER.filter(offered), ...ORDER.filter((c) => !offered(c))]);
const switchedOff = computed(() => ORDER.filter((c) => offered(c) && storedOn(c) && !form[c]));

async function save(version = settings.value?.version) {
  const s = settings.value;
  if (!s || version === undefined) return;
  saving.value = true;
  saveError.value = null;
  try {
    const featureConfiguration = Object.fromEntries(s.capabilities.map((c) => [c, !!form[c]]));
    reset(await updateSettings(projectId.value, { featureConfiguration, timezone: s.timezone, version }));
    forgetProjectSettings(projectId.value);
    showToast("Features saved", "The menu and the content screens follow the new choice.");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    saveError.value = e;
  } finally {
    saving.value = false;
  }
}

async function overwrite() {
  try {
    const latest = await fetchSettings(projectId.value);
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
  if (e.code === "VERSION_CONFLICT") return { title: "Someone else saved the settings meanwhile", detail: "Reload to see their version, or save yours over it." };
  // Field errors name `featureConfiguration.EVENTS`; the screen names the feature instead.
  const named = Object.entries(e.fieldMessages()).map(([path, message]) => {
    const c = path.split(".")[1] as Capability | undefined;
    return `${(c && CAPABILITY_NAMES[c]) || "Features"}: ${message}`;
  });
  return { title: "The features were not saved", detail: named.join(" ") || e.message };
});

onBeforeRouteLeave(
  () =>
    !dirty.value ||
    askConfirm({
      title: "Leave without saving?",
      body: "You have unsaved changes to the features. If you leave now, they are lost.",
      confirmLabel: "Leave without saving",
      cancelLabel: "Keep editing",
      danger: true,
    }),
);
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead title="App settings" :subtitle="section.subtitle">
      <template #actions>
        <span v-if="dirty" class="text-xs font-semibold text-[#855400]">Unsaved changes</span>
        <Button :disabled="!dirty || saving || loading" @click="save()">{{ saving ? "Saving…" : "Save" }}</Button>
      </template>
    </PageHead>
    <SectionTabs :project-id="project.id" section="features" />

    <div v-if="loading && !settings" class="animate-skeleton max-w-[47.5rem] rounded-lg border bg-card" role="status" aria-busy="true" aria-label="Loading the features">
      <div v-for="n in 5" :key="n" class="border-b border-gray-100 px-4 py-4"><div class="h-3 w-40 rounded bg-[#dcdde2]"></div></div>
    </div>

    <div v-else-if="notInitialized" class="max-w-[40rem] rounded-lg border bg-card px-4 py-4">
      <strong class="block text-sm font-bold">No features yet</strong>
      <p class="mt-1 text-sm text-muted-foreground">
        The features come from the Template chosen when the Project is created. Finish
        <RouterLink :to="{ name: 'project-create', query: { resume: project.id } }" class="font-semibold text-primary">Create a Project</RouterLink>
        first.
      </p>
    </div>

    <div v-else-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">
        {{ loadError.platformUnavailable ? "The UNICHE platform is not reachable" : "The features could not be loaded" }}
      </strong>
      <p v-if="loadError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ loadError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <template v-else-if="settings">
      <div v-if="saveErrorText" role="alert" class="mb-5 max-w-[47.5rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-3.5">
        <strong class="block text-sm font-bold text-destructive">{{ saveErrorText.title }}</strong>
        <p class="mt-0.5 text-sm text-gray-700">{{ saveErrorText.detail }}</p>
        <p v-if="saveError?.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ saveError.requestId }}</p>
        <div v-if="saveError?.code === 'VERSION_CONFLICT'" class="mt-3 flex gap-2">
          <Button variant="outline" size="sm" @click="load">Reload</Button>
          <Button size="sm" :disabled="saving" @click="overwrite">Save mine over it</Button>
        </div>
      </div>

      <div v-if="switchedOff.length" class="mb-4 max-w-[47.5rem] rounded-lg border border-l-[3px] border-l-[#d97706] bg-card px-4 py-3 text-sm" role="status">
        <strong class="font-bold">After saving, visitors no longer get {{ switchedOff.map((c) => CAPABILITY_NAMES[c]).join(", ") }}.</strong>
        Its content, Page sections and menu items are left out of the visitor app; nothing is deleted, and Launch lists the
        Pages and menu items that still point at it. Switching it on again brings everything back.
      </div>

      <section class="max-w-[47.5rem] overflow-hidden rounded-lg border bg-card" :aria-busy="saving" aria-label="Features">
        <div v-for="c in rows" :key="c" class="flex flex-wrap items-center gap-3 border-b border-gray-100 px-5 py-3.5 last:border-b-0">
          <div class="min-w-[12.5rem] flex-1" :class="{ 'opacity-60': !offered(c) }">
            <h2 :id="`feature-${c}`" class="text-sm font-bold">{{ CAPABILITY_NAMES[c] }}</h2>
            <p class="text-xs text-muted-foreground">{{ offered(c) ? HINTS[c] : `Not offered by this Project's Template. ${HINTS[c]}` }}</p>
          </div>
          <button
            v-if="offered(c)"
            type="button"
            role="switch"
            :aria-checked="!!form[c]"
            :aria-labelledby="`feature-${c}`"
            :disabled="saving"
            class="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em]"
            :class="form[c] ? 'text-primary' : 'text-gray-500'"
            @click="form[c] = !form[c]"
          >
            {{ form[c] ? "Enabled" : "Disabled" }}
            <span class="relative inline-block h-5 w-9 rounded-full transition-colors" :class="form[c] ? 'bg-primary' : 'bg-gray-300'">
              <span class="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all" :class="form[c] ? 'left-4' : 'left-0.5'"></span>
            </span>
          </button>
          <span v-else class="rounded-full bg-muted px-2.5 py-1 text-2xs font-bold uppercase tracking-[0.06em] text-gray-600">Not in Template</span>
        </div>
      </section>
    </template>
  </main>
</template>
