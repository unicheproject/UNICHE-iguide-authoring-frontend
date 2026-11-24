<script setup lang="ts">
/**
 * The workspace menu (`12` §3, D-062, D-083, D-084, D-085): Dashboard, then the Content, Visitor app, and Project
 * groups. Each group folds open and closed from its heading, and the group of the page being shown always opens; the
 * folded groups are kept in this browser only. Text only, no icons (D-085). Below 768 px the menu is a disclosure above
 * the page, as before.
 */
import { ChevronDown } from "lucide-vue-next";
import { computed, reactive, ref, toRef, watch } from "vue";
import { useRoute } from "vue-router";
import { sectionOff, useProjectSettings } from "@/workspace/projectSettings";
import { navOwner, sectionLocation, workspaceNav, type WorkspaceSection } from "@/workspace/sections";

const props = defineProps<{ projectId: string }>();

// A content kind whose capability is off stays in the menu, greyed with the reason (`12` §3, CMS D-049).
const settings = useProjectSettings(toRef(props, "projectId"));

const route = useRoute();

// Below 768 CSS pixels (a narrow window, or 200% zoom on a laptop) the menu is a disclosure above the page instead
// of a fixed column, so nothing scrolls sideways (WCAG 1.4.10, D-054). It closes when a section opens.
const open = ref(false);
watch(() => route.fullPath, () => (open.value = false));

function isActive(slug: string | null): boolean {
  if (slug === null) return route.name === "project";
  // Dedicated pages declare their section in the route meta; placeholders carry it as a parameter.
  const current = (route.meta.section ?? route.params.section) as string | undefined;
  return !!current && navOwner(current) === slug;
}

interface Group {
  name: string;
  key: string;
  sections: WorkspaceSection[];
}
const groups = computed<Group[]>(() => {
  const result: Group[] = [];
  for (const entry of workspaceNav) {
    if ("group" in entry) result.push({ name: entry.group, key: entry.group.toLowerCase().replace(/\s+/g, "-"), sections: [] });
    else result[result.length - 1]?.sections.push(entry.section);
  }
  return result;
});

// Kept in this browser only; storage may be unavailable (private windows), and the menu then simply starts open.
const STORAGE_KEY = "iguide.cms.nav";
function readClosed(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    return Array.isArray(raw?.closed) ? raw.closed.filter((k: unknown) => typeof k === "string") : [];
  } catch {
    return [];
  }
}
const closed = reactive(new Set<string>(readClosed()));
watch(
  () => [...closed],
  (keys) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ closed: keys }));
    } catch {
      // The choice then lasts until the page is reloaded.
    }
  },
);

const groupHasActive = (group: Group) => group.sections.some((s) => isActive(s.slug));
// The group of the page being shown always opens, so the current page is never folded away.
watch(
  () => route.fullPath,
  () => {
    for (const group of groups.value) if (groupHasActive(group)) closed.delete(group.key);
  },
  { immediate: true },
);
function toggleGroup(group: Group) {
  if (closed.has(group.key)) closed.delete(group.key);
  else closed.add(group.key);
}
const isOpen = (group: Group) => !closed.has(group.key);
</script>

<template>
  <div class="flex-none border-b bg-card px-4 py-2 md:hidden">
    <button
      type="button"
      class="flex items-center gap-2 text-sm font-bold text-primary"
      aria-controls="workspace-nav"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span aria-hidden="true">{{ open ? "✕" : "☰" }}</span> Menu
    </button>
  </div>
  <nav
    id="workspace-nav"
    aria-label="Primary"
    class="workspace-nav overflow-y-auto overflow-x-hidden overscroll-contain border-b bg-card pb-4 pt-2.5 md:flex md:min-h-0 md:w-[14.75rem] md:flex-[0_0_14.75rem] md:flex-col md:border-b-0 md:border-r md:pb-3"
    :class="open ? 'block' : 'hidden'"
  >
    <RouterLink
      :to="{ name: 'project', params: { projectId } }"
      class="nav-item"
      :class="{ active: isActive(null) }"
      :aria-current="isActive(null) ? 'page' : undefined"
    >
      Dashboard
    </RouterLink>

    <template v-for="group in groups" :key="group.key">
      <button
        type="button"
        class="nav-group"
        :aria-expanded="isOpen(group)"
        :aria-controls="`nav-group-${group.key}`"
        @click="toggleGroup(group)"
      >
        <span class="whitespace-nowrap text-2xs font-extrabold uppercase tracking-[0.16em] text-gray-500">{{ group.name }}</span>
        <span class="h-px flex-1 bg-muted" aria-hidden="true"></span>
        <ChevronDown
          class="h-3.5 w-3.5 flex-none text-gray-400 transition-transform duration-200 motion-reduce:transition-none"
          :class="{ '-rotate-90': !isOpen(group) }"
          aria-hidden="true"
        />
      </button>

      <div v-show="isOpen(group)" :id="`nav-group-${group.key}`" class="nav-group-items" role="group" :aria-label="group.name">
        <RouterLink
          v-for="section in group.sections"
          :key="section.slug"
          :to="sectionLocation(projectId, section.slug)"
          class="nav-item"
          :class="{ active: isActive(section.slug) }"
          :aria-current="isActive(section.slug) ? 'page' : undefined"
          :title="sectionOff(settings, section.slug) ?? undefined"
        >
          <span class="min-w-0 flex-1" :class="{ 'text-gray-500': sectionOff(settings, section.slug) && !isActive(section.slug) }">
            {{ section.title }}
          </span>
          <template v-if="sectionOff(settings, section.slug)">
            <span class="off-pill" aria-hidden="true">off</span>
            <span class="sr-only">, off. {{ sectionOff(settings, section.slug) }}</span>
          </template>
        </RouterLink>
      </div>
    </template>
  </nav>
</template>

<style scoped>
/* Opened above the page on a small screen, the menu keeps part of the page in view and scrolls itself (D-062). */
@media (max-width: 767.98px) and (min-height: 420px) {
  .workspace-nav {
    max-height: 55dvh;
  }
}
/* Menu item of the mockup: 3px left marker, purple tint and bold text when active. */
.nav-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  border-left: 3px solid transparent;
  padding: 0.375rem 0.875rem 0.375rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
  text-decoration: none;
  white-space: nowrap;
}
.nav-item:hover {
  background: #f3f4f6;
  color: #374151;
  text-decoration: none;
}
.nav-group {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 0.875rem 0.375rem 0.9375rem;
  text-align: left;
}
.nav-group:hover .text-gray-500 {
  color: #374151;
}
.off-pill {
  flex: none;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  background: #f3f4f6;
  padding: 1px 0.375rem;
  font-size: 0.625rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #4b5563;
}
.nav-item.active,
.nav-item.active:hover {
  border-left-color: #4c1d8b;
  background: rgba(76, 29, 139, 0.08);
  font-weight: 700;
  color: #4c1d8b;
}

/*
 * Beside the page (D-083): the whole menu fits the height it is given. Each row and group heading keeps its usual
 * height while there is room and shrinks in proportion when the window is short, down to a compact minimum; only below
 * that does the menu scroll. Text size does not change.
 */
@media (min-width: 768px) {
  .nav-group-items {
    display: flex;
    flex-direction: column;
    flex: 0 1 auto;
    min-height: 0;
  }
  .nav-item {
    flex: 0 1 2.25rem;
    min-height: 1.375rem;
    padding-top: 0;
    padding-bottom: 0;
    line-height: 1.25;
  }
  .nav-group {
    flex: 0 1 2.5rem;
    min-height: 1.375rem;
    align-items: flex-end;
    padding-top: 0;
    padding-bottom: 0.25rem;
  }
}
</style>
