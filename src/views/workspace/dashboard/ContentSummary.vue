<script setup lang="ts">
/**
 * Content statistics (`12` §3 Dashboard, D-070): one row of counts, each opening its list, zero counts greyed; then
 * one bar per language for the share of counted text fields written, only once content exists.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/platform/api";
import type { ProjectLanguage } from "@/platform/languages";
import type { ContentCount } from "@/platform/overview";
import { itemProgress, type TranslationItem } from "@/workspace/translationCatalog";
import { sectionLocation } from "@/workspace/sections";

const props = defineProps<{
  projectId: string;
  counts: ContentCount[] | null;
  countsError: ApiError | null;
  languages: ProjectLanguage[];
  items: TranslationItem[] | null;
  itemsError: ApiError | null;
}>();
const emit = defineEmits<{ retry: [] }>();

const rows = computed(() => (props.counts ?? []).map((c) => ({ ...c, total: c.active + c.draft })));
const total = computed(() => rows.value.reduce((n, c) => n + c.total, 0));

const bars = computed(() => {
  const items = props.items ?? [];
  if (!items.length) return [];
  return props.languages.map((language) => {
    let filled = 0;
    let all = 0;
    for (const item of items) {
      const p = itemProgress(item, language.languageCode);
      filled += p.filled;
      all += p.total;
    }
    return { language, percent: all ? Math.round((filled / all) * 100) : 0 };
  });
});
</script>

<template>
  <section class="rounded-xl border bg-card px-6 py-5" aria-labelledby="content-heading">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 id="content-heading" class="text-xs font-extrabold uppercase tracking-[0.1em]">Content</h2>
      <p v-if="counts" class="text-xs text-muted-foreground">
        {{ total }} {{ total === 1 ? "resource" : "resources" }}, active and draft
      </p>
    </div>

    <div v-if="countsError" class="mt-3 text-sm text-gray-700">
      <p>The content could not be counted. {{ countsError.platformUnavailable ? "The UNICHE platform is not reachable." : countsError.message }}</p>
      <p v-if="countsError.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ countsError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="emit('retry')">Try again</Button>
    </div>
    <ul v-else-if="!counts" class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] gap-2" aria-busy="true" aria-label="Counting content">
      <li v-for="n in 7" :key="n" class="h-12 animate-pulse rounded-lg bg-muted" />
    </ul>
    <ul v-else class="mt-2 grid grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] gap-1">
      <li v-for="row in rows" :key="row.kind.path">
        <RouterLink
          :to="sectionLocation(projectId, row.kind.section)"
          class="flex items-baseline gap-2.5 rounded-lg px-2.5 py-2.5 no-underline hover:bg-muted"
          :class="row.total ? 'text-foreground' : 'text-muted-foreground'"
        >
          <span class="text-2xl font-extrabold tabular-nums leading-none">{{ row.total }}</span>
          <span class="text-sm font-semibold leading-tight">{{ row.kind.label }}</span>
        </RouterLink>
      </li>
    </ul>

    <div v-if="itemsError" class="mt-4 border-t pt-4 text-sm text-gray-700">
      <p>Translation progress could not be loaded. {{ itemsError.platformUnavailable ? "The UNICHE platform is not reachable." : itemsError.message }}</p>
    </div>
    <ul v-else-if="bars.length" class="mt-4 grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-x-8 gap-y-4 border-t pt-4" aria-label="Translation progress">
      <li v-for="bar in bars" :key="bar.language.languageCode">
        <div class="flex items-baseline justify-between gap-3 text-sm">
          <span class="font-bold" :lang="bar.language.languageCode">
            {{ bar.language.displayName }}<span v-if="bar.language.isDefault" class="font-medium text-muted-foreground"> · default</span>
          </span>
          <span class="tabular-nums text-gray-700">{{ bar.percent }}%</span>
        </div>
        <div
          class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          :aria-label="`${bar.language.displayName} translated`"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="bar.percent"
        >
          <div class="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" :style="{ width: `${bar.percent}%` }" />
        </div>
      </li>
    </ul>
    <p v-if="bars.length" class="mt-3 text-xs text-muted-foreground">
      Share of the text fields written in each language.
      <RouterLink :to="sectionLocation(projectId, 'translations')" class="font-semibold text-primary">Open translations</RouterLink>
    </p>
  </section>
</template>
