<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { onClickOutside, onKeyStroke } from "@vueuse/core";
import { useRoute } from "vue-router";
import { formatDate, statusChipStyle } from "@/lib/format";
import {
  canCreateProjects,
  findOrganisation,
  findProject,
  loadProjects,
  needsSetup,
  projectsState,
  projectTarget as target,
} from "@/stores/projects";

const route = useRoute();
const open = ref(false);
const root = ref<HTMLElement | null>(null);

const currentId = computed(() =>
  typeof route.params.projectId === "string" ? route.params.projectId : null,
);
const current = computed(() => (currentId.value ? findProject(currentId.value) : undefined));
const currentOrg = computed(() => (current.value ? findOrganisation(current.value.orgId) : undefined));
const projectCount = computed(() => projectsState.groups.reduce((n, g) => n + g.projects.length, 0));

const subtitle = computed(() => {
  if (current.value) return `${currentOrg.value?.name ?? "Organisation"} · ${current.value.slug}`;
  if (projectsState.status === "loading") return "Loading projects…";
  if (projectsState.status === "error") return "Projects could not be loaded";
  return projectCount.value === 1 ? "1 project" : `${projectCount.value} projects`;
});

onClickOutside(root, () => {
  open.value = false;
});
onKeyStroke("Escape", () => {
  open.value = false;
});
watch(() => route.fullPath, () => {
  open.value = false;
});
</script>

<template>
  <div ref="root" class="relative ml-1.5 min-w-0 flex-[0_1_21.25rem]">
    <button
      type="button"
      class="flex w-full items-center gap-2.5 overflow-hidden rounded-lg border px-3 py-1.5 text-left"
      :class="open ? 'bg-muted' : 'bg-card hover:bg-muted'"
      :aria-expanded="open"
      aria-controls="project-switcher-menu"
      @click="open = !open"
    >
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-bold text-foreground">
          {{ current?.name ?? "Select a project" }}
        </span>
        <span class="block truncate text-2xs text-muted-foreground">{{ subtitle }}</span>
      </span>
      <span
        v-if="current"
        class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-extrabold uppercase tracking-[0.07em]"
        :style="statusChipStyle(current.status)"
      >
        <span class="inline-block h-[0.3125rem] w-[0.3125rem] rounded-full bg-current"></span>{{ current.status }}
      </span>
      <span class="text-2xs text-muted-foreground" aria-hidden="true">{{ open ? "▴" : "▾" }}</span>
    </button>

    <div
      v-if="open"
      id="project-switcher-menu"
      class="absolute left-0 top-[calc(100%+0.5rem)] z-[80] flex max-h-[70vh] w-[21.25rem] flex-col overflow-hidden rounded-lg border bg-card shadow-[0_18px_44px_rgba(3,7,18,0.18)]"
    >
      <!-- Only the list scrolls, so "Create Project" stays in reach however many Projects there are. -->
      <div class="min-h-0 flex-1 overflow-y-auto">
        <div v-if="projectsState.status === 'loading'" class="animate-skeleton px-3.5 py-3" aria-busy="true">
          <div class="mb-2 h-2.5 w-2/5 rounded bg-[#e6e7eb]"></div>
          <div class="mb-2 h-3 w-3/4 rounded bg-[#dcdde2]"></div>
          <div class="h-3 w-3/5 rounded bg-[#dcdde2]"></div>
          <span class="sr-only">Loading projects</span>
        </div>

        <div v-else-if="projectsState.status === 'error'" role="alert" class="px-3.5 py-3">
          <p class="text-xs font-bold text-destructive">
            {{
              projectsState.error?.platformUnavailable
                ? "The UNICHE platform is not reachable"
                : "Projects could not be loaded"
            }}
          </p>
          <p v-if="projectsState.error?.requestId" class="mt-0.5 font-mono text-2xs text-muted-foreground">
            Request id {{ projectsState.error.requestId }}
          </p>
          <button type="button" class="mt-2 text-xs font-bold text-primary hover:opacity-75" @click="loadProjects()">
            Try again
          </button>
        </div>

        <template v-else>
          <p v-if="!projectsState.groups.length" class="px-3.5 py-3 text-xs text-muted-foreground">
            The UNICHE Catalogue lists no organisations or projects for you yet.
          </p>
          <div v-for="group in projectsState.groups" :key="group.organisation.id">
            <div
              class="border-b bg-muted px-3.5 py-2 text-2xs font-extrabold uppercase tracking-[0.12em] text-muted-foreground"
            >
              {{ group.organisation.name }}
            </div>
            <p v-if="!group.projects.length" class="border-b border-gray-100 px-3.5 py-2.5 text-xs text-muted-foreground">
              No projects yet.
            </p>
            <ul>
              <li v-for="project in group.projects" :key="project.id">
                <RouterLink
                  :to="target(project)"
                  class="block border-b border-l-[3px] border-b-gray-100 px-3.5 py-2.5 text-left no-underline hover:bg-muted hover:no-underline"
                  :class="project.id === currentId ? 'border-l-primary bg-primary/[0.06]' : 'border-l-transparent'"
                  :aria-current="project.id === currentId ? 'page' : undefined"
                >
                  <span class="flex items-center gap-1.5">
                    <span class="min-w-0 flex-1 break-words text-xs font-bold text-foreground">{{ project.name }}</span>
                    <span
                      class="rounded-full px-1.5 py-0.5 text-2xs font-extrabold uppercase tracking-[0.07em]"
                      :style="statusChipStyle(needsSetup(project) ? 'DRAFT' : project.status)"
                    >
                      {{ needsSetup(project) ? "Setup" : project.status }}
                    </span>
                  </span>
                  <span v-if="needsSetup(project)" class="mt-0.5 block text-2xs font-bold text-primary">
                    Not initialized · resume initialization
                  </span>
                  <span v-else class="mt-0.5 block break-words text-2xs text-muted-foreground">
                    <template v-if="project.template">{{ project.template.name }} · </template>{{ project.slug }} · updated
                    {{ formatDate(project.updatedAt) }}
                  </span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </template>
      </div>

      <!-- The projects page from anywhere a Project is open; the switcher closes on the route change. -->
      <div class="flex-shrink-0 border-t bg-card shadow-[0_-4px_10px_rgba(3,7,18,0.05)]">
        <RouterLink
          :to="{ name: 'home' }"
          class="block px-3.5 py-3 text-left text-xs font-bold text-primary no-underline hover:bg-muted hover:no-underline"
        >
          See all projects <span aria-hidden="true">→</span>
        </RouterLink>
        <RouterLink
          v-if="canCreateProjects"
          :to="{ name: 'project-create' }"
          class="block border-t border-gray-100 px-3.5 py-3 text-left text-xs font-bold text-primary no-underline hover:bg-muted hover:no-underline"
        >
          + Create Project
        </RouterLink>
      </div>
    </div>
  </div>
</template>
