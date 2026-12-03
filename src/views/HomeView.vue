<script setup lang="ts">
/**
 * The welcome page and Project picker (`12` §3 Project picker; D-110, D-119, after the owner's design): every Project
 * as an equal-height card with a cover, grouped by organisation and sorted by last update, with a search and All / Live / Ready / In setup tabs that count each.
 * "Live" is kept for a Project whose visitor app is live; an initialized one is "Ready"; one not initialized is "In
 * setup" with "Resume setup". The page is the picker, so the header carries no Project switcher here.
 */
import { computed, ref } from "vue";
import { Plus, Search } from "lucide-vue-next";
import ProjectCover from "@/components/ProjectCover.vue";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { session } from "@/platform/auth";
import { canCreateProjects, loadProjects, needsSetup, projectsState, projectTarget as target } from "@/stores/projects";

/** A Project as the store holds it (read-only). */
type Project = (typeof projectsState.groups)[number]["projects"][number];

const firstName = computed(() => session.user?.displayName.split(" ")[0] ?? "");

type Stage = "live" | "ready" | "setup";
const stageOf = (p: Project): Stage => (needsSetup(p) ? "setup" : p.applicationStatus === "LIVE" ? "live" : "ready");
const STAGE_LABEL: Record<Stage, string> = { live: "Live", ready: "Ready", setup: "In setup" };

const time = (p: Project) => (p.updatedAt ? Date.parse(p.updatedAt) : 0);
const all = computed(() => projectsState.groups.flatMap((g) => g.projects.map((p) => ({ project: p, organisation: g.organisation.name }))));
const total = computed(() => all.value.length);

const query = ref("");
type Tab = "all" | Stage;
const tab = ref<Tab>("all");
const counts = computed(() => {
  const c: Record<Tab, number> = { all: total.value, live: 0, ready: 0, setup: 0 };
  for (const { project } of all.value) c[stageOf(project)]++;
  return c;
});
/** All, then the stages with Projects in them; Live shows once a Project is live. */
const tabs = computed(() => (["all", "live", "ready", "setup"] as Tab[]).filter((t) => t === "all" || counts.value[t] > 0));

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const matches = (p: Project, organisation: string) => {
  const q = normalize(query.value.trim());
  if (!q) return true;
  return [p.name, p.slug, organisation, p.template?.name ?? ""].some((t) => normalize(t).includes(q));
};

const groups = computed(() =>
  projectsState.groups
    .map((g) => ({
      organisation: g.organisation,
      projects: g.projects
        .filter((p) => (tab.value === "all" || stageOf(p) === tab.value) && matches(p, g.organisation.name))
        .sort((a, b) => time(b) - time(a)),
    }))
    .filter((g) => g.projects.length),
);
const shown = computed(() => groups.value.reduce((n, g) => n + g.projects.length, 0));


const meta = (p: Project) =>
  [p.template?.name, p.updatedAt ? `Updated ${formatDate(p.updatedAt)}` : null].filter(Boolean).join(" · ");
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <div class="mx-auto flex max-w-[78rem] flex-col gap-6">
      <div class="flex flex-wrap items-end gap-4">
        <div class="min-w-[min(100%,18rem)] flex-1">
          <h1 class="text-2xl font-bold leading-tight tracking-[-0.01em]">Welcome, {{ firstName }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">Pick a project to keep working on, or start a new one.</p>
        </div>
        <label class="relative w-full sm:w-[18rem]">
          <span class="sr-only">Search projects</span>
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            v-model="query"
            type="search"
            :placeholder="total ? `Search ${total} projects` : 'Search projects'"
            class="w-full rounded-lg border-[1.5px] bg-card py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </label>
        <Button v-if="canCreateProjects" as-child class="rounded-lg normal-case tracking-normal">
          <RouterLink :to="{ name: 'project-create' }" class="text-primary-foreground no-underline hover:text-primary-foreground hover:no-underline">
            <Plus class="h-4 w-4" aria-hidden="true" />New project
          </RouterLink>
        </Button>
      </div>

      <div
        v-if="projectsState.status === 'loading' || projectsState.status === 'idle'"
        class="animate-skeleton flex flex-col gap-5"
        role="status"
        aria-busy="true"
        aria-label="Loading projects"
      >
        <div class="h-[12rem] rounded-xl bg-[#e6e7eb]"></div>
        <div class="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-4">
          <div v-for="n in 4" :key="n" class="h-[14rem] rounded-xl bg-[#eceef1]"></div>
        </div>
      </div>

      <div
        v-else-if="projectsState.status === 'error' && projectsState.error"
        role="alert"
        class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4"
      >
        <strong class="block text-sm font-bold text-destructive">
          {{ projectsState.error.platformUnavailable ? "The UNICHE platform is not reachable" : "Your projects could not be loaded" }}
        </strong>
        <p class="mt-1 text-sm text-gray-700">{{ projectsState.error.message }}</p>
        <p v-if="projectsState.error.requestId" class="mt-1 font-mono text-xs text-muted-foreground">
          Request id {{ projectsState.error.requestId }}
        </p>
        <Button variant="outline" size="sm" class="mt-3" @click="loadProjects()">Try again</Button>
      </div>

      <div v-else-if="!total" class="max-w-[40rem] rounded-lg border bg-card px-4 py-4">
        <strong class="block text-sm font-bold">No projects yet</strong>
        <p class="mt-1 text-sm text-muted-foreground">
          {{
            canCreateProjects
              ? "A Project holds one visitor application. Create the first one to start authoring."
              : "A manager of your organisation can create a Project or add you to one in the UNICHE Catalogue."
          }}
        </p>
      </div>

      <template v-else>
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex flex-wrap gap-1.5" role="group" aria-label="Show">
            <button
              v-for="t in tabs"
              :key="t"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
              :class="tab === t ? 'bg-primary text-white' : 'bg-card text-gray-700 hover:bg-muted'"
              :aria-pressed="tab === t"
              @click="tab = t"
            >
              {{ t === "all" ? "All" : STAGE_LABEL[t] }}
              <span class="rounded-full px-1.5 text-2xs tabular-nums" :class="tab === t ? 'bg-white/20' : 'bg-muted'">{{ counts[t] }}</span>
            </button>
          </div>
          <span class="ml-auto text-xs text-muted-foreground">Sorted by last updated</span>
        </div>

        <p v-if="!shown" class="rounded-lg border bg-card px-4 py-6 text-center text-sm text-muted-foreground" role="status">
          No project matches{{ query.trim() ? ` “${query.trim()}”` : "" }}.
        </p>

        <section v-for="group in groups" :key="group.organisation.id" :aria-labelledby="`org-${group.organisation.id}`">
          <h2 :id="`org-${group.organisation.id}`" class="mb-3 flex items-baseline gap-2">
            <span class="text-base font-bold">{{ group.organisation.name }}</span>
            <span class="text-xs font-normal text-muted-foreground">{{ group.projects.length }} {{ group.projects.length === 1 ? "project" : "projects" }}</span>
          </h2>
          <ul class="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-4">
            <li v-for="project in group.projects" :key="project.id">
              <RouterLink
                :to="target(project)"
                class="group flex flex-col overflow-hidden rounded-xl border bg-card text-foreground no-underline shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] hover:border-primary/50 hover:text-foreground hover:no-underline hover:shadow-[0_4px_14px_rgba(0,0,0,0.08)]"
              >
                <span class="relative block aspect-[16/9] w-full shrink-0 overflow-hidden">
                  <ProjectCover :project-id="project.id" :enabled="!needsSetup(project)" />
                  <span
                    class="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-0.5 text-2xs font-bold shadow-[0_1px_3px_rgba(0,0,0,0.15)]"
                    :class="stageOf(project) === 'setup' ? 'text-[#855400]' : 'text-gray-800'"
                  >
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      :class="{ 'bg-[#16a34a]': stageOf(project) === 'live', 'bg-gray-400': stageOf(project) === 'ready', 'bg-[#d97706]': stageOf(project) === 'setup' }"
                      aria-hidden="true"
                    ></span>
                    {{ STAGE_LABEL[stageOf(project)] }}
                  </span>
                </span>
                <!-- A fixed height, so every card is the same size whatever it holds. -->
                <span class="flex h-[9.25rem] flex-col gap-1 overflow-hidden px-3.5 pb-3.5 pt-3">
                  <!-- Two lines are kept for every title, so long ones read in full and every card stays the same height. -->
                  <span class="line-clamp-2 min-h-[2.5em] break-words text-sm font-bold leading-[1.25em]" :title="project.name">{{ project.name }}</span>
                  <span class="truncate font-mono text-2xs leading-[1.4em] text-muted-foreground">{{ project.slug }}</span>
                  <template v-if="needsSetup(project)">
                    <span class="mt-0.5 text-xs text-muted-foreground">Setup not finished</span>
                    <span class="mt-auto pt-2.5">
                      <span class="inline-flex rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 group-hover:bg-amber-200">Resume setup</span>
                    </span>
                  </template>
                  <span v-else class="mt-0.5 line-clamp-2 text-xs leading-[1.35em] text-muted-foreground">{{ meta(project) }}</span>
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </main>
</template>
