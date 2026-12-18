<script setup lang="ts">
/*
 * Visitor app → Launch (`12` §3 Launch, DECISIONS.md D-133): readiness, the Application status, and Deployment Packages
 * on one screen. A three-step strip with live state (fix what blocks, set the app LIVE, generate a package); the
 * blocking issues and the warnings (six at most until "Show all") with a link to where each is fixed; the status with
 * only the transitions `03` §2 allows from it, each with its gate (backend D-050). The status history and the
 * packages wait for the backend (G-043).
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { Check, RefreshCw } from "lucide-vue-next";
import PageHead from "@/components/PageHead.vue";
import StatusChip from "@/components/StatusChip.vue";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/platform/api";
import { describeIssue, fetchReadiness, issueLink, kindName, type Readiness, type ReadinessIssue } from "@/platform/readiness";
import { changeApplicationStatus, fetchSettings, type ApplicationStatus, type ProjectSettings } from "@/platform/settings";
import { askConfirm } from "@/stores/confirm";
import { connection } from "@/stores/connection";
import { showToast } from "@/stores/toast";
import { useCurrentProject } from "@/workspace/currentProject";
import { forgetProjectSettings } from "@/workspace/projectSettings";
import { findSection } from "@/workspace/sections";

const section = findSection("launch")!;
const project = useCurrentProject();
const projectId = computed(() => project.value.id);

const settings = ref<ProjectSettings | null>(null);
const readiness = ref<Readiness | null>(null);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
/** When readiness was last computed, for "Checked just now". */
const checkedAt = ref<Date | null>(null);
const now = ref(Date.now());
const tick = setInterval(() => (now.value = Date.now()), 30_000);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  loading.value = true;
  loadError.value = null;
  try {
    const [s, r] = await Promise.all([fetchSettings(projectId.value, signal), fetchReadiness(projectId.value, signal)]);
    settings.value = s;
    readiness.value = r;
    checkedAt.value = new Date();
    now.value = Date.now();
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

watch(projectId, load, { immediate: true });
onBeforeUnmount(() => {
  controller?.abort();
  clearInterval(tick);
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const checkedText = computed(() => {
  if (!checkedAt.value) return "";
  const minutes = Math.floor((now.value - checkedAt.value.getTime()) / 60_000);
  return minutes < 1 ? "Checked just now" : `Checked ${plural(minutes, "minute", "minutes")} ago`;
});

const status = computed<ApplicationStatus>(() => settings.value?.applicationStatus ?? "DRAFT");
const blocking = computed(() => readiness.value?.blocking ?? []);
const warnings = computed(() => readiness.value?.warnings ?? []);

// The three steps of `12` §3, each with its live state. ----------------------------------------------------------

type StepState = "done" | "now" | "later";
const steps = computed<{ key: string; title: string; text: string; state: StepState }[]>(() => {
  const clear = !blocking.value.length;
  const live = status.value === "LIVE";
  return [
    {
      key: "fix",
      title: "Fix what blocks you",
      text: clear ? "Nothing blocks going live" : `${plural(blocking.value.length, "issue blocks", "issues block")} going live`,
      state: clear ? "done" : "now",
    },
    {
      key: "live",
      title: "Set the app LIVE",
      text: live ? "Visitors can open the app" : status.value === "SUSPENDED" ? "Suspended: visitors see “temporarily unavailable”" : "Visitors cannot open the app yet",
      state: live ? "done" : clear ? "now" : "later",
    },
    {
      key: "package",
      title: "Generate a package",
      text: "Builds for web, mobile and kiosk: not available yet",
      state: "later",
    },
  ];
});

// Readiness lists. ----------------------------------------------------------------------------------------------------

const WARNINGS_SHOWN = 6;
const allWarnings = ref(false);
const shownWarnings = computed(() => (allWarnings.value ? warnings.value : warnings.value.slice(0, WARNINGS_SHOWN)));
const issueKey = (i: ReadinessIssue, n: number) => `${i.resourceType}:${i.resourceId ?? ""}:${i.path}:${i.code}:${i.languageCode ?? ""}:${n}`;
const issueTitle = (i: ReadinessIssue) => (i.resourceType === "PROJECT" ? "Project" : i.title || `Untitled ${kindName(i.resourceType).toLowerCase()}`);

// The Application status: the transitions `03` §2 allows from the current one, each with its gate. --------------------

interface Transition {
  target: ApplicationStatus;
  label: string;
  /** What the move does, in the author's terms. */
  effect: string;
  /** Becoming LIVE waits for readiness; suspending and deactivating never wait. */
  gated: boolean;
  tone: "primary" | "danger" | "outline";
  confirm?: { title: string; body: string; label: string };
}

const EXPLANATION: Record<ApplicationStatus, string> = {
  DRAFT: "Visitors cannot open the app: it answers “not found”. You can still try everything in Preview.",
  LIVE: "Visitors are served the active content. Changes to active content reach them once applied.",
  SUSPENDED: "Installed apps show “temporarily unavailable”. Nothing is deleted, and the content is untouched.",
};

const transitions = computed<Transition[]>(() => {
  const deactivate: Transition = {
    target: "DRAFT",
    label: "Deactivate",
    effect: "Back to DRAFT: the app answers “not found”, as before launch.",
    gated: false,
    tone: "outline",
    confirm: {
      title: "Deactivate the app?",
      body: "Visitors and installed apps get “not found” until you activate it again. Nothing is deleted.",
      label: "Deactivate",
    },
  };
  switch (status.value) {
    case "DRAFT":
      return [{ target: "LIVE", label: "Activate", effect: "DRAFT to LIVE: visitors can open the app.", gated: true, tone: "primary" }];
    case "LIVE":
      return [
        {
          target: "SUSPENDED",
          label: "Suspend",
          effect: "LIVE to SUSPENDED: a temporary pause, for example during maintenance.",
          gated: false,
          tone: "danger",
          confirm: {
            title: "Suspend the app?",
            body: "Visitors will see a “temporarily unavailable” message until you resume. Nothing is deleted.",
            label: "Suspend",
          },
        },
        deactivate,
      ];
    case "SUSPENDED":
      return [{ target: "LIVE", label: "Resume", effect: "SUSPENDED to LIVE: the same checks as activating.", gated: true, tone: "primary" }, deactivate];
  }
  return [];
});

const busy = ref<ApplicationStatus | null>(null);
const blockedNote = computed(() => `Blocked by ${plural(blocking.value.length, "readiness issue", "readiness issues")}`);

async function move(t: Transition) {
  if (!settings.value || busy.value) return;
  if (t.confirm && !(await askConfirm({ title: t.confirm.title, body: t.confirm.body, confirmLabel: t.confirm.label, danger: t.tone === "danger" }))) return;
  busy.value = t.target;
  try {
    settings.value = await changeApplicationStatus(projectId.value, t.target, settings.value.version);
    forgetProjectSettings(projectId.value);
    const done: Record<ApplicationStatus, [string, string]> = {
      LIVE: [t.label === "Resume" ? "The app is live again" : "The app is live", "Visitors can open it now."],
      SUSPENDED: ["The app is suspended", "Visitors see “temporarily unavailable” until you resume."],
      DRAFT: ["The app is deactivated", "It is back to DRAFT; visitors get “not found”."],
    };
    showToast(done[t.target][0], done[t.target][1], t.target === "LIVE" ? "success" : "warning");
    void refreshReadiness();
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 409) {
      showToast("Someone changed the settings meanwhile", "The status is reloaded; check it and try again.", "error");
      await load();
    } else if (e.status === 422 && t.target === "LIVE") {
      showToast("Cannot go live yet", "New blocking issues were found; they are listed under Readiness.", "error");
      await refreshReadiness();
    } else {
      showToast(`Could not ${t.label.toLowerCase()} the app`, e.message, "error");
    }
  } finally {
    busy.value = null;
  }
}

const rechecking = ref(false);
async function refreshReadiness() {
  rechecking.value = true;
  try {
    readiness.value = await fetchReadiness(projectId.value);
    checkedAt.value = new Date();
    now.value = Date.now();
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    showToast("The checks could not be run", e.message, "error");
  } finally {
    rechecking.value = false;
  }
}
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-10 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle">
      <template #actions>
        <span v-if="checkedText" class="text-xs text-muted-foreground" aria-live="polite">{{ checkedText }}</span>
        <Button variant="outline" :disabled="loading || rechecking || connection.offline" @click="refreshReadiness">
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': rechecking }" aria-hidden="true" />
          Recheck
        </Button>
      </template>
    </PageHead>

    <div v-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">
        {{
          loadError.platformUnavailable
            ? "The UNICHE platform is not reachable"
            : loadError.hasCode("PROJECT_NOT_INITIALIZED")
              ? "The project is not set up yet"
              : "Launch could not be loaded"
        }}
      </strong>
      <p class="mt-1 text-sm text-gray-700">
        {{ loadError.hasCode("PROJECT_NOT_INITIALIZED") ? "Choose a template and its languages first; then the app can go live." : loadError.message }}
      </p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <div v-else-if="loading && !settings" class="animate-skeleton space-y-4" role="status" aria-busy="true" aria-label="Loading Launch">
      <div class="h-[6.5rem] rounded-lg border bg-card"></div>
      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div class="h-[22rem] rounded-lg border bg-card"></div>
        <div class="h-[16rem] rounded-lg border bg-card"></div>
      </div>
    </div>

    <template v-else-if="settings">
      <!-- The three steps (`12` §3), with live state. -->
      <section class="mb-4 rounded-lg border bg-card p-4" aria-labelledby="launch-steps">
        <h2 id="launch-steps" class="sr-only">Steps to launch</h2>
        <ol class="grid gap-2.5 md:grid-cols-3">
          <li
            v-for="(step, i) in steps"
            :key="step.key"
            class="flex gap-2.5 rounded-lg border px-3 py-3"
            :class="step.state === 'now' ? 'border-primary/50 bg-accent/40' : ''"
            :aria-current="step.state === 'now' ? 'step' : undefined"
          >
            <span
              class="flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-extrabold"
              :class="step.state === 'done' ? 'bg-primary text-white' : step.state === 'now' ? 'border-2 border-primary text-primary' : 'bg-muted text-muted-foreground'"
              aria-hidden="true"
            >
              <Check v-if="step.state === 'done'" class="h-3.5 w-3.5" />
              <template v-else>{{ i + 1 }}</template>
            </span>
            <span class="min-w-0">
              <span class="block text-sm font-bold" :class="step.state === 'later' ? 'text-muted-foreground' : 'text-foreground'">
                {{ step.title }}<span class="sr-only">: {{ step.state === "done" ? "done" : step.state === "now" ? "to do now" : "later" }}</span>
              </span>
              <span class="block text-xs text-muted-foreground">{{ step.text }}</span>
            </span>
          </li>
        </ol>
      </section>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <!-- Readiness: blocking issues, then warnings. -->
        <section id="launch-readiness" class="min-w-0 overflow-hidden rounded-lg border bg-card" aria-labelledby="launch-readiness-heading">
          <div class="flex flex-wrap items-baseline justify-between gap-2 px-4 pb-3 pt-3.5">
            <h2 id="launch-readiness-heading" class="text-sm font-bold">Readiness</h2>
            <p class="text-xs" :class="blocking.length ? 'font-semibold text-destructive' : 'text-[#1d6b3a]'">
              {{ blocking.length ? `Not ready to go live · ${plural(blocking.length, "blocking issue", "blocking issues")}` : "Ready to go live" }}
              <span class="font-normal text-muted-foreground"> · {{ plural(warnings.length, "warning", "warnings") }}</span>
            </p>
          </div>

          <h3 class="border-t bg-muted/40 px-4 py-2 text-2xs font-extrabold uppercase tracking-[0.07em] text-muted-foreground">
            Blocking issues <span class="tabular-nums">({{ blocking.length }})</span>
          </h3>
          <p v-if="!blocking.length" class="px-4 py-3 text-sm text-muted-foreground">Nothing blocks going live.</p>
          <ul v-else>
            <li v-for="(issue, n) in blocking" :key="issueKey(issue, n)" class="issue-row">
              <span class="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-destructive" aria-hidden="true"></span>
              <span class="min-w-0 flex-1">
                <span class="block text-sm">
                  <strong class="font-semibold">{{ issueTitle(issue) }}</strong>
                  <span class="text-muted-foreground"> · {{ kindName(issue.resourceType) }}</span>
                  <span v-if="issue.languageCode" class="ml-1.5 rounded border px-1 text-2xs font-bold uppercase text-muted-foreground">{{ issue.languageCode }}</span>
                </span>
                <span class="block text-xs text-gray-700">{{ describeIssue(issue) }}</span>
              </span>
              <RouterLink v-if="issueLink(projectId, issue)" :to="issueLink(projectId, issue)!" class="fix-link">
                Fix<span class="sr-only">: {{ issueTitle(issue) }}</span>
              </RouterLink>
            </li>
          </ul>

          <h3 class="border-t bg-muted/40 px-4 py-2 text-2xs font-extrabold uppercase tracking-[0.07em] text-muted-foreground">
            Warnings <span class="tabular-nums">({{ warnings.length }})</span>
          </h3>
          <p v-if="!warnings.length" class="px-4 py-3 text-sm text-muted-foreground">No warnings.</p>
          <template v-else>
            <p class="px-4 pt-2.5 text-xs text-muted-foreground">Warnings do not stop the app going live, but visitors may notice them.</p>
            <ul>
              <li v-for="(issue, n) in shownWarnings" :key="issueKey(issue, n)" class="issue-row">
                <span class="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-[#e8a33d]" aria-hidden="true"></span>
                <span class="min-w-0 flex-1">
                  <span class="block text-sm">
                    <strong class="font-semibold">{{ issueTitle(issue) }}</strong>
                    <span class="text-muted-foreground"> · {{ kindName(issue.resourceType) }}</span>
                    <span v-if="issue.languageCode" class="ml-1.5 rounded border px-1 text-2xs font-bold uppercase text-muted-foreground">{{ issue.languageCode }}</span>
                  </span>
                  <span class="block text-xs text-gray-700">{{ describeIssue(issue) }}</span>
                </span>
                <RouterLink v-if="issueLink(projectId, issue)" :to="issueLink(projectId, issue)!" class="fix-link">
                  Fix<span class="sr-only">: {{ issueTitle(issue) }}</span>
                </RouterLink>
              </li>
            </ul>
            <div v-if="warnings.length > WARNINGS_SHOWN" class="border-t px-4 py-2.5">
              <button type="button" class="text-xs font-bold text-primary hover:opacity-75" :aria-expanded="allWarnings" @click="allWarnings = !allWarnings">
                {{ allWarnings ? "Show fewer" : `Show all ${warnings.length} warnings` }}
              </button>
            </div>
          </template>
        </section>

        <div class="flex min-w-0 flex-col gap-4">
          <!-- The Application status (`03` §2): its meaning, and only the moves allowed from it. -->
          <section class="rounded-lg border bg-card p-4" aria-labelledby="launch-status-heading">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h2 id="launch-status-heading" class="text-sm font-bold">Application status</h2>
              <StatusChip :status="status" size="page" />
            </div>
            <p class="text-sm text-gray-700">{{ EXPLANATION[status] }}</p>

            <ul class="mt-4 flex flex-col gap-3 border-t pt-3.5">
              <li v-for="t in transitions" :key="t.target">
                <div class="flex flex-wrap items-center gap-2">
                  <Button
                    :variant="t.tone === 'primary' ? 'default' : 'outline'"
                    :class="t.tone === 'danger' ? 'border-destructive/50 text-destructive hover:bg-destructive/5 hover:text-destructive' : ''"
                    :disabled="!!busy || connection.offline || (t.gated && blocking.length > 0)"
                    :aria-describedby="`launch-gate-${t.target}`"
                    @click="move(t)"
                  >
                    {{ busy === t.target ? `${t.label}…` : t.label }}
                  </Button>
                </div>
                <p :id="`launch-gate-${t.target}`" class="mt-1.5 text-xs text-muted-foreground">
                  {{ t.effect }}
                  <template v-if="t.gated">
                    <a v-if="blocking.length" href="#launch-readiness" class="font-semibold text-destructive underline-offset-2 hover:text-primary">{{ blockedNote }}.</a>
                    <span v-else class="font-semibold text-[#1d6b3a]">Readiness: nothing blocks.</span>
                  </template>
                </p>
              </li>
            </ul>

            <div class="mt-4 border-t pt-3">
              <h3 class="text-xs font-bold text-foreground">History</h3>
              <p class="mt-0.5 text-xs text-muted-foreground">Who changed the status, and when, will show here once the audit log exists.</p>
            </div>
          </section>

          <!-- Deployment Packages (`04` §13): not offered by the backend yet. -->
          <section class="rounded-lg border bg-card p-4" aria-labelledby="launch-packages-heading">
            <h2 id="launch-packages-heading" class="text-sm font-bold">Deployment packages</h2>
            <p class="mt-1 text-sm text-gray-700">
              A package holds the app built for each enabled surface (web, mobile, kiosk) with installation steps. Content
              is not in it: the app reads it live, so a package does not need rebuilding when content changes.
            </p>
            <p class="mt-2 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Not available yet: iGuide cannot build packages so far.</p>
          </section>
        </div>
      </div>
    </template>
  </main>
</template>

<style scoped>
.issue-row {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  border-top: 1px solid #f3f4f6;
  padding: 0.625rem 1rem;
}
.issue-row:first-child {
  border-top: 0;
}
.fix-link {
  flex: none;
  border-radius: 9999px;
  border: 1px solid #e5e7eb;
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: hsl(var(--primary));
}
.fix-link:hover {
  border-color: hsl(var(--primary) / 0.5);
  background: hsl(var(--accent));
}
</style>
