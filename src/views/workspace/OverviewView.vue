<script setup lang="ts">
/*
 * Visitor app overview (`12` §3, mockup screen 09). The content, the languages, and the menus (D-055) exist in
 * the backend; Pages, Theme, Preview, and Launch show their place with a note instead of data (GAPS.md G-009).
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/platform/api";
import { fetchProjectLanguages, type ProjectLanguage } from "@/platform/languages";
import { listNavigations, type Navigation } from "@/platform/navigation";
import { fetchContentCounts, type ContentCount } from "@/platform/overview";
import { useCurrentProject } from "@/workspace/currentProject";
import { findSection, sectionLocation } from "@/workspace/sections";

const section = findSection("overview")!;
const project = useCurrentProject();
const projectId = computed(() => project.value.id);

const counts = ref<ContentCount[]>([]);
const languages = ref<ProjectLanguage[]>([]);
const menus = ref<Navigation[]>([]);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  loading.value = true;
  loadError.value = null;
  try {
    const [c, l, n] = await Promise.all([
      fetchContentCounts(projectId.value, signal),
      fetchProjectLanguages(projectId.value, signal),
      listNavigations(projectId.value, signal),
    ]);
    menus.value = n;
    counts.value = c;
    languages.value = l.languages;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

watch(projectId, load, { immediate: true });
onBeforeUnmount(() => controller?.abort());

const total = computed(() => counts.value.reduce((n, c) => n + c.active + c.draft, 0));
const defaultLanguage = computed(() => languages.value.find((l) => l.isDefault));

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const navigationText = computed(() => {
  const main = menus.value.find((m) => m.context === "PRIMARY")?.items.length ?? 0;
  const footer = menus.value.find((m) => m.context === "FOOTER")?.items.length ?? 0;
  if (!main && !footer) return "No menu yet";
  return `Main menu ${plural(main, "item", "items")} · ${plural(footer, "footer link", "footer links")}`;
});

interface Step {
  title: string;
  text: string;
  to?: ReturnType<typeof sectionLocation>;
}

const steps = computed<Step[]>(() => [
  {
    title: "Content",
    text: total.value ? `${plural(total.value, "resource", "resources")} authored once` : "No content yet",
    to: sectionLocation(projectId.value, "places"),
  },
  { title: "Pages", text: "Not available yet" },
  {
    title: "Navigation",
    text: navigationText.value,
    to: sectionLocation(projectId.value, "navigation"),
  },
  {
    title: "App settings",
    text: languages.value.length
      ? `${plural(languages.value.length, "language", "languages")}${defaultLanguage.value ? ` · default ${defaultLanguage.value.displayName}` : ""}`
      : "No languages yet",
    to: sectionLocation(projectId.value, "languages"),
  },
  { title: "Preview and Launch", text: "Not available yet" },
]);

const pending = [
  {
    title: "Pages",
    text: "Each Page with its sections and the menus that reach it; a Page no menu reaches is marked unreachable.",
  },
  { title: "Navigation", text: "The primary menu and the footer links, each item with its target; broken targets in red." },
  { title: "Theme", text: "The theme colours, applied to every Page on every surface, with their contrast checked." },
  { title: "Preview", text: "One thumbnail per enabled surface, opening the Preview on that surface." },
];
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle" />

    <div v-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">
        {{ loadError.platformUnavailable ? "The UNICHE platform is not reachable" : "The overview could not be loaded" }}
      </strong>
      <p class="mt-1 text-sm text-gray-700">{{ loadError.message }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <div v-else-if="loading" class="animate-skeleton space-y-4" role="status" aria-busy="true" aria-label="Loading the overview">
      <div class="h-[7.5rem] rounded-lg border bg-card"></div>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(18.75rem,1fr))] gap-4">
        <div v-for="n in 3" :key="n" class="h-[13.75rem] rounded-lg border bg-card"></div>
      </div>
    </div>

    <template v-else>
      <section class="mb-4 rounded-lg border bg-card p-4" aria-labelledby="overview-steps">
        <h2 id="overview-steps" class="mb-3 text-xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
          How it fits together
        </h2>
        <ol class="grid grid-cols-[repeat(auto-fit,minmax(10.625rem,1fr))] gap-2.5">
          <li v-for="(step, i) in steps" :key="step.title" class="min-w-0">
            <component
              :is="step.to ? RouterLink : 'div'"
              :to="step.to"
              class="block h-full rounded-lg border px-3.5 py-3"
              :class="step.to ? 'hover:border-primary hover:bg-accent/40' : 'bg-muted/40'"
            >
              <span class="block text-2xs font-bold text-muted-foreground">{{ i + 1 }}</span>
              <span class="block text-sm font-bold" :class="step.to ? 'text-primary' : 'text-muted-foreground'">
                {{ step.title }}
              </span>
              <span class="block text-xs text-muted-foreground">{{ step.text }}</span>
            </component>
          </li>
        </ol>
      </section>

      <div class="grid grid-cols-[repeat(auto-fill,minmax(18.75rem,1fr))] items-start gap-4">
        <section class="rounded-lg border bg-card" aria-labelledby="overview-content">
          <div class="flex items-center justify-between border-b px-4 py-3.5">
            <h2 id="overview-content" class="text-sm font-bold">Content</h2>
            <span class="text-xs text-muted-foreground">active · draft</span>
          </div>
          <ul class="divide-y">
            <li v-for="c in counts" :key="c.kind.path">
              <RouterLink
                :to="sectionLocation(projectId, c.kind.section)"
                class="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-accent/40"
                :class="c.active + c.draft ? '' : 'text-muted-foreground'"
              >
                <span class="font-semibold">{{ c.kind.label }}</span>
                <span class="tabular-nums">
                  <span :class="c.active ? 'font-bold' : ''">{{ c.active }}</span>
                  <span class="text-muted-foreground"> · {{ c.draft }}</span>
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>

        <section v-for="p in pending" :key="p.title" class="rounded-lg border bg-card" :aria-label="p.title">
          <div class="border-b px-4 py-3.5">
            <h2 class="text-sm font-bold">{{ p.title }}</h2>
          </div>
          <div class="px-4 py-4 text-sm">
            <p class="text-muted-foreground">{{ p.text }}</p>
            <p class="mt-2 font-semibold">Not available yet: the authoring backend does not offer {{ p.title }} yet.</p>
          </div>
        </section>
      </div>
    </template>
  </main>
</template>
