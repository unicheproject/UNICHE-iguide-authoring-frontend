<script setup lang="ts">
/**
 * The Dashboard's status card (`12` §3 Dashboard, D-022, D-070): the Project's situation in one heading and one
 * sentence, at most three blocking items, one action, and the rest of the readiness list one click away.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import StatusChip from "@/components/StatusChip.vue";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/platform/api";
import { describeIssue, issueLink, kindName, type Readiness, type ReadinessIssue } from "@/platform/readiness";
import { sectionLocation } from "@/workspace/sections";

const props = defineProps<{
  projectId: string;
  readiness: Readiness | null;
  error: ApiError | null;
  revision: number | null;
}>();
const emit = defineEmits<{ retry: [] }>();

const blocking = computed(() => props.readiness?.blocking ?? []);
const warnings = computed(() => props.readiness?.warnings ?? []);
const blocked = computed(() => !!props.readiness && !props.readiness.activatable);
const shown = computed(() => blocking.value.slice(0, 3));
const rest = computed(() => blocking.value.slice(3));

const link = (issue: ReadinessIssue) => issueLink(props.projectId, issue);
const where = (issue: ReadinessIssue) =>
  issue.resourceType === "PROJECT" ? "Project" : `${kindName(issue.resourceType)}${issue.title ? ` “${issue.title}”` : ""}`;
const detail = (issue: ReadinessIssue) =>
  [describeIssue(issue), issue.languageCode ? `(${issue.languageCode})` : ""].filter(Boolean).join(" ");

/** The one action: the first blocking item that can be opened, else the preview. */
const firstFix = computed(() => blocking.value.map(link).find((l) => l) ?? null);

const heading = computed(() => {
  if (!props.readiness) return "";
  if (!blocked.value) return "Ready for visitors";
  const n = blocking.value.length;
  return `${n} ${n === 1 ? "blocking issue" : "blocking issues"} to fix`;
});
const sentence = computed(() =>
  blocked.value
    ? "The visitor app cannot go live until these are fixed in the active content."
    : "Nothing blocks the visitor app from going live with its active content.",
);
const moreLabel = computed(() => {
  const parts = [];
  if (rest.value.length) parts.push(`${rest.value.length} more blocking`);
  if (warnings.value.length) parts.push(`${warnings.value.length} ${warnings.value.length === 1 ? "warning" : "warnings"}`);
  return parts.length ? `All readiness issues, including ${parts.join(" and ")}` : "";
});
</script>

<template>
  <section
    class="rounded-xl border border-l-[3px] bg-card px-6 py-5"
    :class="blocked ? 'border-l-destructive' : readiness ? 'border-l-[#0c6d62]' : 'border-l-border'"
    aria-labelledby="status-heading"
    aria-live="polite"
  >
    <div v-if="error" class="text-sm text-gray-700">
      <h2 id="status-heading" class="text-base font-bold text-foreground">Readiness could not be checked</h2>
      <p class="mt-1">{{ error.platformUnavailable ? "The UNICHE platform is not reachable." : error.message }}</p>
      <p v-if="error.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ error.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="emit('retry')">Try again</Button>
    </div>

    <div v-else-if="!readiness" aria-busy="true">
      <h2 id="status-heading" class="sr-only">Checking readiness</h2>
      <div class="h-5 w-56 animate-pulse rounded bg-muted" />
      <div class="mt-3 h-3.5 w-80 max-w-full animate-pulse rounded bg-muted" />
      <p class="mt-3 text-sm text-muted-foreground">Checking what visitors would see…</p>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0 flex-1 basis-[17.5rem]">
          <div class="flex flex-wrap items-center gap-2.5">
            <h2 id="status-heading" class="text-xl font-bold leading-snug">{{ heading }}</h2>
            <StatusChip :status="blocked ? 'FAILED' : 'READY'" :label="blocked ? 'Blocking' : 'Ready'" />
          </div>
          <p class="mt-1.5 max-w-[68ch] text-sm text-gray-700">{{ sentence }}</p>
        </div>
        <Button v-if="blocked && firstFix" as-child>
          <RouterLink :to="firstFix">Fix first issue</RouterLink>
        </Button>
        <Button v-else-if="!blocked" as-child variant="outline">
          <RouterLink :to="sectionLocation(projectId, 'preview')">Open preview</RouterLink>
        </Button>
      </div>

      <ul v-if="shown.length" class="mt-4 divide-y border-t">
        <li v-for="(issue, i) in shown" :key="`${issue.resourceId}-${issue.path}-${issue.code}-${i}`" class="flex items-center gap-4 py-3">
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold">{{ where(issue) }}</p>
            <p class="mt-0.5 text-sm text-gray-700">{{ detail(issue) }}</p>
          </div>
          <RouterLink
            v-if="link(issue)"
            :to="link(issue)!"
            class="shrink-0 text-xs font-bold uppercase tracking-[0.06em] text-primary no-underline hover:underline"
          >
            Fix<span class="sr-only"> {{ where(issue) }}</span>
          </RouterLink>
        </li>
      </ul>

      <div class="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-t pt-3 text-xs">
        <details v-if="moreLabel" class="group min-w-0 basis-full sm:basis-auto">
          <summary class="cursor-pointer font-bold text-primary marker:text-primary">{{ moreLabel }}</summary>
          <ul class="mt-2 flex flex-col gap-2 pb-1 text-sm">
            <li v-for="(issue, i) in [...rest, ...warnings]" :key="`m-${issue.resourceId}-${issue.path}-${issue.code}-${i}`">
              <StatusChip
                :status="i < rest.length ? 'FAILED' : 'PENDING'"
                :label="i < rest.length ? 'Blocking' : 'Warning'"
                class="mr-2 align-[0.0625rem]"
              />
              <RouterLink v-if="link(issue)" :to="link(issue)!" class="font-semibold text-primary no-underline hover:underline">{{ where(issue) }}</RouterLink>
              <span v-else class="font-semibold">{{ where(issue) }}</span>: {{ detail(issue) }}
            </li>
          </ul>
        </details>
        <span v-if="revision !== null" class="text-muted-foreground">Content revision {{ revision }}</span>
      </div>
    </template>
  </section>
</template>
