<script setup lang="ts">
/**
 * The Dashboard's status banner (`12` §3 Dashboard, D-022, D-070, D-094): the Project's situation in one heading and
 * one sentence beside an icon tile, and one action. Blocked, the first three blocking items show under it; the full
 * readiness list (blocking items, then warnings) opens in a dialog from "Review N warnings" or from the Suggested
 * next steps (D-097).
 */
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import { Check, CircleAlert } from "lucide-vue-next";
import AppDialog from "@/components/AppDialog.vue";
import StatusChip from "@/components/StatusChip.vue";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/platform/api";
import { describeIssue, issueLink, kindName, type Readiness, type ReadinessIssue } from "@/platform/readiness";

const props = defineProps<{
  projectId: string;
  readiness: Readiness | null;
  error: ApiError | null;
  /** `LIVE` once the visitor app is activated; anything else reads as not live yet. */
  applicationStatus: string | null;
}>();
const emit = defineEmits<{ retry: [] }>();

const blocking = computed(() => props.readiness?.blocking ?? []);
const warnings = computed(() => props.readiness?.warnings ?? []);
const blocked = computed(() => !!props.readiness && !props.readiness.activatable);
const live = computed(() => props.applicationStatus === "LIVE");
const shown = computed(() => (blocked.value ? blocking.value.slice(0, 3) : []));

const link = (issue: ReadinessIssue) => issueLink(props.projectId, issue);
const where = (issue: ReadinessIssue) =>
  issue.resourceType === "PROJECT" ? "Project" : `${kindName(issue.resourceType)}${issue.title ? ` “${issue.title}”` : ""}`;
const detail = (issue: ReadinessIssue) =>
  [describeIssue(issue), issue.languageCode ? `(${issue.languageCode})` : ""].filter(Boolean).join(" ");

const firstFix = computed(() => blocking.value.map(link).find((l) => l) ?? null);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const heading = computed(() => {
  if (blocked.value) return `${plural(blocking.value.length, "blocking issue", "blocking issues")} to fix`;
  return live.value ? "Your visitor app is live" : "Ready for visitors";
});
const lead = computed(() => {
  if (blocked.value) return "The visitor app cannot go live until these are fixed in the active content.";
  return live.value
    ? "Visitors can see all active content. Nothing is blocking it"
    : "Nothing blocks the visitor app from going live with its active content";
});
const tail = computed(() => {
  if (blocked.value) return null;
  const n = warnings.value.length;
  return n ? { before: ", but there are ", count: plural(n, "warning", "warnings"), after: " worth a look." } : { before: ".", count: "", after: "" };
});

/** The full list: blocking items beyond the three shown, then the warnings. */
const listed = computed(() => [
  ...blocking.value.slice(shown.value.length).map((issue) => ({ issue, blocking: true })),
  ...warnings.value.map((issue) => ({ issue, blocking: false })),
]);
const reviewLabel = computed(() => {
  if (!listed.value.length) return "";
  if (!blocked.value) return `Review ${plural(warnings.value.length, "warning", "warnings")}`;
  return `All ${plural(blocking.value.length + warnings.value.length, "issue", "issues")}`;
});

/** In the dialog every blocking item shows, including the three under the banner. */
const listedBlocking = computed(() => blocking.value.map((issue) => ({ issue, blocking: true })));
const listedWarnings = computed(() => listed.value.filter((l) => !l.blocking));
const dialogTitle = computed(() =>
  blocked.value ? `Readiness issues (${blocking.value.length + warnings.value.length})` : `Warnings (${warnings.value.length})`,
);

const open = ref(false);
/** Opens the full list in a dialog, also for the "Review" step of the Suggested next steps. */
function openIssues() {
  if (listed.value.length) open.value = true;
}
defineExpose({ openIssues });
</script>

<template>
  <section class="rounded-xl border bg-card px-5 py-4" aria-labelledby="status-heading" aria-live="polite">
    <div v-if="error" class="text-sm text-gray-700">
      <h2 id="status-heading" class="text-base font-bold text-foreground">Readiness could not be checked</h2>
      <p class="mt-1">{{ error.platformUnavailable ? "The UNICHE platform is not reachable." : error.message }}</p>
      <p v-if="error.requestId" class="mt-0.5 font-mono text-xs text-muted-foreground">Request id {{ error.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="emit('retry')">Try again</Button>
    </div>

    <div v-else-if="!readiness" class="flex items-center gap-4" aria-busy="true">
      <h2 id="status-heading" class="sr-only">Checking readiness</h2>
      <div class="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-muted" />
      <div class="min-w-0 flex-1">
        <div class="h-4 w-56 max-w-full animate-pulse rounded bg-muted" />
        <p class="mt-2 text-sm text-muted-foreground">Checking what visitors would see…</p>
      </div>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
          :class="blocked ? 'bg-destructive/10 text-destructive' : 'bg-[#0c6d62]/10 text-[#0c6d62]'"
          aria-hidden="true"
        >
          <CircleAlert v-if="blocked" class="h-5 w-5" />
          <Check v-else class="h-5 w-5" :stroke-width="2.5" />
        </span>
        <div class="min-w-0 flex-1 basis-[16rem]">
          <h2 id="status-heading" class="text-base font-bold leading-snug">
            {{ heading }}<span class="sr-only">{{ blocked ? " (blocking)" : " (ready)" }}</span>
          </h2>
          <p class="mt-0.5 text-sm text-gray-700">
            {{ lead }}<template v-if="tail">{{ tail.before }}<strong class="font-bold text-foreground">{{ tail.count }}</strong>{{ tail.after }}</template>
          </p>
        </div>
        <Button v-if="blocked && firstFix" as-child size="sm">
          <RouterLink :to="firstFix">Fix first issue</RouterLink>
        </Button>
        <button
          v-if="reviewLabel"
          type="button"
          class="inline-flex shrink-0 items-center rounded-lg px-3.5 py-2 text-xs font-bold transition-colors"
          :class="blocked ? 'border bg-card text-foreground hover:bg-muted' : 'bg-amber-100 text-amber-900 hover:bg-amber-200'"
          aria-haspopup="dialog"
          @click="openIssues()"
        >
          {{ reviewLabel }}
        </button>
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
            class="shrink-0 text-xs font-bold uppercase tracking-[0.06em] text-primary no-underline hover:opacity-75"
          >
            Fix<span class="sr-only"> {{ where(issue) }}</span>
          </RouterLink>
        </li>
      </ul>

      <AppDialog v-if="open" :title="dialogTitle" width="40rem" @close="open = false">
        <p class="mb-3 text-sm text-gray-700">
          {{ blocked
            ? "Blocking issues keep the visitor app from going live. Warnings do not, but fixing them improves the app."
            : "None of these block visitors, but fixing them improves the app." }}
        </p>
        <template v-for="group in [{ key: 'b', heading: 'Blocking', items: listedBlocking }, { key: 'w', heading: 'Warnings', items: listedWarnings }]" :key="group.key">
          <template v-if="group.items.length">
            <h3 v-if="blocked" class="mb-1 mt-3 text-2xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">
              {{ group.heading }} · {{ group.items.length }}
            </h3>
            <ul class="divide-y border-y">
              <li
                v-for="({ issue, blocking: isBlocking }, i) in group.items"
                :key="`${group.key}-${issue.resourceId}-${issue.path}-${issue.code}-${i}`"
                class="flex items-start gap-3 py-2.5 text-sm"
              >
                <StatusChip
                  :status="isBlocking ? 'FAILED' : 'PENDING'"
                  :label="isBlocking ? 'Blocking' : 'Warning'"
                  class="mt-0.5 shrink-0"
                />
                <div class="min-w-0 flex-1">
                  <p class="font-semibold">{{ where(issue) }}</p>
                  <p class="mt-0.5 text-gray-700">{{ detail(issue) }}</p>
                </div>
                <RouterLink
                  v-if="link(issue)"
                  :to="link(issue)!"
                  class="mt-0.5 shrink-0 text-xs font-bold uppercase tracking-[0.06em] text-primary no-underline hover:opacity-75"
                  @click="open = false"
                >
                  Fix<span class="sr-only"> {{ where(issue) }}</span>
                </RouterLink>
              </li>
            </ul>
          </template>
        </template>
        <template #actions>
          <Button variant="outline" @click="open = false">Close</Button>
        </template>
      </AppDialog>
    </template>
  </section>
</template>
