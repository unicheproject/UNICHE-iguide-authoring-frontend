<script setup lang="ts">
/**
 * The Dashboard answers "what do I do now" (`12` §3 Dashboard, DECISIONS.md D-022, D-070, D-094): the status banner;
 * the changes waiting to be applied; the Suggested next steps (or, for a Project without content, the getting-started
 * guide) beside the Languages and Project details cards; then "Your content" as tiles. Deletion lives in Project →
 * Settings (D-072). Every panel loads on its own, so one failing read never blanks the page.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/platform/api";
import { listNavigations } from "@/platform/navigation";
import { fetchContentCounts, type ContentCount } from "@/platform/overview";
import { fetchReadiness, type Readiness } from "@/platform/readiness";
import { fetchSettings } from "@/platform/settings";
import { findOrganisation } from "@/stores/projects";
import { useCurrentProject } from "@/workspace/currentProject";
import { sectionLocation } from "@/workspace/sections";
import { loadItems, type TranslationItem } from "@/workspace/translationCatalog";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import ContentSummary from "./dashboard/ContentSummary.vue";
import GettingStarted from "./dashboard/GettingStarted.vue";
import LanguagesCard from "./dashboard/LanguagesCard.vue";
import { languageProgress } from "./dashboard/languageProgress";
import NextSteps from "./dashboard/NextSteps.vue";
import PendingChanges from "./dashboard/PendingChanges.vue";
import StatusCard from "./dashboard/StatusCard.vue";

const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const organisationName = computed(() => findOrganisation(project.value.orgId)?.name ?? "Organisation");
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);

/** Runs one panel's read: aborted on Project switch, its error kept apart from the other panels'. */
function panel<T>(read: (signal: AbortSignal) => Promise<T>) {
  const data = ref<T | null>(null) as { value: T | null };
  const error = ref<ApiError | null>(null);
  let controller: AbortController | null = null;
  async function load() {
    controller?.abort();
    controller = new AbortController();
    const signal = controller.signal;
    error.value = null;
    try {
      data.value = await read(signal);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      if (!(e instanceof ApiError)) throw e;
      error.value = e;
    }
  }
  const reset = () => {
    controller?.abort();
    data.value = null;
  };
  onBeforeUnmount(() => controller?.abort());
  return { data, error, load, reset };
}

const readiness = panel<Readiness>((s) => fetchReadiness(projectId.value, s));
const revision = panel<number>(async (s) => (await fetchSettings(projectId.value, s)).contentRevision);
const counts = panel<ContentCount[]>((s) => fetchContentCounts(projectId.value, s));
const menuItems = panel<number>(async (s) => (await listNavigations(projectId.value, s)).find((m) => m.context === "PRIMARY")?.items.length ?? 0);
const items = panel<TranslationItem[]>((s) => loadItems(projectId.value, defaultLanguage.value, s));

watch(
  projectId,
  () => {
    for (const p of [readiness, revision, counts, menuItems, items]) p.reset();
    void readiness.load();
    void revision.load();
    void counts.load();
    void menuItems.load();
  },
  { immediate: true },
);
// Titles come in the default language, so the items wait for the languages.
watch([projectId, defaultLanguage, languagesLoading], () => {
  if (!languagesLoading.value) void items.load();
}, { immediate: true });

/** After an apply or discard: what visitors see, and the pending list, have moved. */
function refreshAfterChange() {
  void readiness.load();
  void revision.load();
  void items.load();
}

const totalContent = computed(() => counts.data.value?.reduce((n, c) => n + c.active + c.draft, 0) ?? null);
const countOf = (path: string) => {
  const c = counts.data.value?.find((row) => row.kind.path === path);
  return c ? c.active + c.draft : 0;
};
const empty = computed(() => project.value.initialized && totalContent.value === 0);
const pending = computed(() =>
  (items.data.value ?? []).filter((i) => i.status === "ACTIVE" && i.hasWorkingCopy && i.kind !== "assets"),
);

const subtitle = computed(() => {
  if (!project.value.initialized) return "Finish setting up this Project to start adding content.";
  if (empty.value) return "Nothing here yet. Follow the steps below to build your visitor app.";
  const r = readiness.data.value;
  if (!r) return `${project.value.name} · ${organisationName.value}`;
  if (r.activatable) return "Nothing blocks visitors from seeing the active content.";
  const n = r.blocking.length;
  return `${n} ${n === 1 ? "blocking issue stands" : "blocking issues stand"} between this content and visitors.`;
});

const progress = computed(() => languageProgress(languages.value, items.data.value ?? []));
const statusCard = ref<InstanceType<typeof StatusCard> | null>(null);

const details = computed(() => [
  { label: "Organisation", value: organisationName.value },
  { label: "Slug", value: project.value.slug },
  ...(project.value.template ? [{ label: "Template", value: `${project.value.template.name} v${project.value.template.version}` }] : []),
  { label: "Created", value: formatDate(project.value.createdAt) },
  { label: "Last updated", value: formatDate(project.value.updatedAt) },
  ...(revision.data.value !== null ? [{ label: "Content revision", value: String(revision.data.value) }] : []),
]);
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead title="Dashboard" :subtitle="subtitle" :status="project.status">
      <template v-if="project.initialized" #actions>
        <Button as-child variant="brand">
          <RouterLink :to="sectionLocation(projectId, 'preview')">Preview</RouterLink>
        </Button>
      </template>
    </PageHead>

    <div class="flex max-w-[72rem] flex-col gap-4">
      <section
        v-if="!project.initialized"
        class="rounded-xl border border-l-[3px] border-l-[#855400] bg-card px-6 py-5"
        aria-labelledby="setup-title"
      >
        <h2 id="setup-title" class="text-xl font-bold leading-snug">This Project is not initialized</h2>
        <p class="mt-1.5 max-w-[68ch] text-sm text-gray-700">
          It has no Template yet: pick a Template and a style, then its languages and surfaces, to finish setting it up.
        </p>
        <Button as-child class="mt-4">
          <RouterLink :to="{ name: 'project-create', query: { resume: project.id } }">Resume initialization</RouterLink>
        </Button>
      </section>

      <template v-else>
        <StatusCard
          v-if="!empty"
          ref="statusCard"
          :project-id="projectId"
          :readiness="readiness.data.value"
          :error="readiness.error.value"
          :application-status="project.applicationStatus"
          @retry="readiness.load()"
        />

        <PendingChanges v-if="pending.length" :project-id="projectId" :items="pending" @changed="refreshAfterChange" />
      </template>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div v-if="project.initialized" class="min-w-0">
          <GettingStarted
            v-if="empty"
            :project-id="projectId"
            :places="countOf('places')"
            :pois="countOf('pois')"
            :menu-items="menuItems.data.value ?? 0"
          />
          <NextSteps
            v-else
            :project-id="projectId"
            :progress="progress"
            :count-of="countOf"
            :readiness="readiness.data.value"
            @review="statusCard?.openIssues()"
          />
        </div>

        <div class="flex min-w-0 flex-col gap-4" :class="project.initialized ? '' : 'lg:col-span-2'">
          <LanguagesCard
            v-if="project.initialized && !empty"
            :project-id="projectId"
            :progress="progress"
            :error="items.error.value"
            :loading="languagesLoading || (!items.data.value && !items.error.value)"
          />

          <section class="rounded-xl border bg-card px-5 py-4" aria-labelledby="details-heading">
            <h2 id="details-heading" class="text-base font-bold">Project details</h2>
            <p v-if="project.summary" class="mt-2 border-b pb-3 text-xs text-gray-700">{{ project.summary }}</p>
            <dl class="mt-2 flex flex-col gap-1.5 text-xs">
              <div v-for="d in details" :key="d.label" class="flex items-baseline justify-between gap-4">
                <dt class="shrink-0 text-gray-700">{{ d.label }}</dt>
                <dd class="min-w-0 break-words text-right font-semibold">{{ d.value }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <ContentSummary
        v-if="project.initialized"
        :project-id="projectId"
        :counts="counts.data.value"
        :counts-error="counts.error.value"
        @retry="counts.load()"
      />
    </div>
  </main>
</template>
