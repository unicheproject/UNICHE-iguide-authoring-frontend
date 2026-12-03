<script setup lang="ts">
/** Languages of the Dashboard (D-070, D-094): one bar per language for the share of text fields written. */
import { RouterLink } from "vue-router";
import type { ApiError } from "@/platform/api";
import { sectionLocation } from "@/workspace/sections";
import type { LanguageProgress } from "./languageProgress";

defineProps<{ projectId: string; progress: LanguageProgress[]; error: ApiError | null; loading: boolean }>();
</script>

<template>
  <section class="rounded-xl border bg-card px-5 py-4" aria-labelledby="languages-heading">
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="languages-heading" class="text-base font-bold">Languages</h2>
      <RouterLink :to="sectionLocation(projectId, 'translations')" class="shrink-0 text-xs font-semibold text-primary underline-offset-2 hover:underline">
        Open translations
      </RouterLink>
    </div>

    <p v-if="error" class="mt-3 text-sm text-gray-700">
      Translation progress could not be loaded. {{ error.platformUnavailable ? "The UNICHE platform is not reachable." : error.message }}
    </p>
    <div v-else-if="loading" class="mt-3 flex flex-col gap-3" aria-busy="true" aria-label="Loading translation progress">
      <div v-for="n in 2" :key="n" class="h-8 animate-pulse rounded bg-muted" />
    </div>
    <p v-else-if="!progress.length" class="mt-3 text-sm text-muted-foreground">Nothing written yet.</p>
    <template v-else>
      <ul class="mt-3 flex flex-col gap-3" aria-label="Translation progress">
        <li v-for="bar in progress" :key="bar.language.languageCode">
          <div class="flex items-baseline justify-between gap-3 text-xs">
            <span class="font-bold" :lang="bar.language.languageCode">
              {{ bar.language.displayName }}<span v-if="bar.language.isDefault" class="font-medium text-muted-foreground" lang="en"> · default</span>
            </span>
            <span class="tabular-nums text-gray-700">{{ bar.percent }}%</span>
          </div>
          <div
            class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            :aria-label="`${bar.englishName} written`"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="bar.percent"
          >
            <div class="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" :style="{ width: `${bar.percent}%` }" />
          </div>
        </li>
      </ul>
      <p class="mt-3 text-2xs text-muted-foreground">Share of text fields written in each language.</p>
    </template>
  </section>
</template>
