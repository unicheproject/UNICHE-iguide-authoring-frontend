<script setup lang="ts">
/**
 * Suggested next steps of a Project with content (D-094): finish each language's texts, add the first Route, review
 * the readiness warnings. The list is stable: a step that is done stays, ticked and without its action, so "n of m
 * done" means something. Shown instead of the getting-started guide once content exists.
 */
import { computed } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import { Check } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import type { Readiness } from "@/platform/readiness";
import { sectionLocation } from "@/workspace/sections";
import type { LanguageProgress } from "./languageProgress";

const props = defineProps<{
  projectId: string;
  progress: LanguageProgress[];
  /** Active plus draft, by content path ("routes", "guides", "events"). */
  countOf: (path: string) => number;
  readiness: Readiness | null;
}>();
const emit = defineEmits<{ review: [] }>();

interface Step {
  key: string;
  title: string;
  text: string;
  done: boolean;
  percent?: number;
  action?: string;
  to?: RouteLocationRaw;
  onAction?: () => void;
}

function languageText(p: LanguageProgress): string {
  if (p.language.isDefault) return `${p.language.displayName} is your default language, so visitors see it first.`;
  if (p.language.languageCode === "en") return "Most international visitors will read this version.";
  return `Visitors who choose ${p.englishName} read this version.`;
}

const steps = computed<Step[]>(() => {
  const list: Step[] = props.progress.map((p) => ({
    key: `lang-${p.language.languageCode}`,
    title: `Finish the ${p.englishName} texts`,
    text: languageText(p),
    done: p.percent >= 100,
    percent: p.percent,
    action: "Continue",
    to: sectionLocation(props.projectId, "translations"),
  }));

  const routes = props.countOf("routes");
  const empty = (["routes", "guides", "events"] as const).filter((k) => props.countOf(k) === 0);
  const joined = empty.length > 1 ? `${empty.slice(0, -1).join(", ")} and ${empty[empty.length - 1]}` : (empty[0] ?? "");
  const emptyText = joined
    ? `${joined[0].toUpperCase()}${joined.slice(1)} ${empty.length === 1 ? "is" : "are"} still empty. `
    : "";
  list.push({
    key: "route",
    title: "Add your first route",
    text: `${routes ? "" : emptyText}A route links your places into a walk.`,
    done: routes > 0,
    action: "Add route",
    to: sectionLocation(props.projectId, "routes"),
  });

  const warnings = props.readiness?.warnings.length ?? null;
  if (warnings !== null) {
    list.push({
      key: "warnings",
      title: warnings ? `Review the ${warnings} ${warnings === 1 ? "warning" : "warnings"}` : "Review the warnings",
      text: warnings
        ? `${warnings === 1 ? "It does not block" : "None of them block"} visitors, but fixing ${warnings === 1 ? "it" : "them"} improves the app.`
        : "There are no warnings left.",
      done: warnings === 0,
      action: "Review",
      onAction: () => emit("review"),
    });
  }
  return list;
});

const doneCount = computed(() => steps.value.filter((s) => s.done).length);
</script>

<template>
  <section class="rounded-xl border bg-card px-5 py-4" aria-labelledby="next-heading">
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="next-heading" class="text-base font-bold">Suggested next steps</h2>
      <p class="shrink-0 text-xs text-muted-foreground">{{ doneCount }} of {{ steps.length }} done</p>
    </div>

    <ol class="mt-2 divide-y">
      <li v-for="step in steps" :key="step.key" class="flex items-center gap-3.5 py-3">
        <span
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
          :class="step.done ? 'bg-[#0c6d62] text-white' : 'border-[1.5px] border-gray-400'"
          aria-hidden="true"
        >
          <Check v-if="step.done" class="h-3 w-3" :stroke-width="3" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold" :class="step.done ? 'text-muted-foreground line-through decoration-1' : ''">
            {{ step.title }}<span class="sr-only">{{ step.done ? ", done" : "" }}</span>
          </p>
          <p class="mt-0.5 text-xs text-gray-700">{{ step.text }}</p>
          <div v-if="step.percent !== undefined" class="mt-2 flex items-center gap-2.5">
            <div
              class="h-1.5 w-full max-w-[9.5rem] overflow-hidden rounded-full bg-muted"
              role="progressbar"
              :aria-label="`${step.title}: written`"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="step.percent"
            >
              <div class="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" :style="{ width: `${step.percent}%` }" />
            </div>
            <span class="text-2xs tabular-nums text-gray-700">{{ step.percent }}%</span>
          </div>
        </div>
        <template v-if="!step.done && step.action">
          <Button v-if="step.to" as-child variant="secondary" size="sm" class="shrink-0 rounded-lg normal-case tracking-normal shadow-none">
            <RouterLink :to="step.to">{{ step.action }}<span class="sr-only">: {{ step.title }}</span></RouterLink>
          </Button>
          <Button v-else variant="secondary" size="sm" class="shrink-0 rounded-lg normal-case tracking-normal shadow-none" @click="step.onAction?.()">
            {{ step.action }}<span class="sr-only">: {{ step.title }}</span>
          </Button>
        </template>
      </li>
    </ol>
  </section>
</template>
