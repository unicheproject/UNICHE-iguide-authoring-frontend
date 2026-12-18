<script setup lang="ts" generic="T extends EditableResource">
/**
 * Page frame of every Resource editor, arranged as the prototype's (AGENTS.md section 6, DECISIONS.md D-023): breadcrumb
 * trail (D-058), loading and error states, page head with the status and pending-changes chips and Save (DRAFT) or Apply
 * changes (ACTIVE), the working-copy banner with Save draft and Discard (spec 12 section 3, Resource editors), the
 * read-only banner for ARCHIVED Resources, the error summary, then a 760px form column beside a 310px side column:
 * Preview in app, Status and visibility, Translations, and Used in. Also the status-change, version-conflict, and
 * apply-conflict dialogs. The editor's own fields go in the default slot.
 */
import { computed, ref, watch } from "vue";
import type { RouteLocationRaw } from "vue-router";
import AppBreadcrumbs, { type Crumb } from "@/components/AppBreadcrumbs.vue";
import AppDialog from "@/components/AppDialog.vue";
import PageHead from "@/components/PageHead.vue";
import StatusChangeDialog from "@/components/StatusChangeDialog.vue";
import { Button } from "@/components/ui/button";
import ResourcePreview from "@/components/editor/ResourcePreview.vue";
import EditorDialogs from "@/components/editor/EditorDialogs.vue";
import { askConfirm } from "@/stores/confirm";
import { showToast } from "@/stores/toast";
import { formatDate } from "@/lib/format";
import { session } from "@/platform/auth";
import { connection } from "@/stores/connection";
import { describeIssue } from "@/platform/readiness";
import type { ResourceReference } from "@/platform/references";
import { referenceKindLabel } from "@/workspace/referenceLinks";
import type { PreviewModel } from "@/workspace/preview";
import type { LanguageStatus } from "@/workspace/translationStatus";
import type { EditableResource, ResourceEditor } from "@/workspace/useResourceEditor";
import { PINNED_HEAD_CLASS, PINNED_HEAD_STUCK_CLASS, usePinnedHead } from "@/workspace/usePinnedHead";

const props = defineProps<{
  editor: ResourceEditor<T>;
  backLabel: string;
  backTo: RouteLocationRaw;
  title: string;
  subtitle: string;
  /** What a draft still needs before it can be activated, shown in the Status panel. */
  activationHint: string;
  referenceLink?: (reference: ResourceReference) => RouteLocationRaw | null;
  /** Something else the page needs is still loading, such as the Project's languages. */
  pending?: boolean;
  /**
   * The form opens with the language tabs of `TranslationsPanel`, so the side panels start level with the
   * first card below the tabs rather than with the tabs themselves.
   */
  tabbed?: boolean;
  /** The Resource as visitors would see it, from the live form; offers the "Preview" action when given. */
  preview?: PreviewModel | null;
  /** Per enabled language, how many of the kind's translated fields hold text; shown under Status. */
  translations?: LanguageStatus[];
  /**
   * An editor saved with this one (D-115): a Spatial Area's map or floor plan. Save and Apply changes act on both,
   * "Unsaved changes" covers both, and activating the page's Resource also activates a DRAFT companion.
   */
  companion?: ResourceEditor<any> | null;
  companionTitle?: string;
}>();

const languageProgress = (s: LanguageStatus) =>
  s.filled === 0 ? "Missing" : s.filled === s.total ? "Complete" : `Partial (${s.filled} of ${s.total} fields)`;
const dotClass = (s: LanguageStatus) =>
  s.filled === 0 ? "border-2 border-gray-300 bg-white" : s.filled === s.total ? "bg-primary" : "bg-[#b26be3]";

const previewOpen = ref(false);
/**
 * The preview pop-up has one size whatever the surface (D-123): 960px wide, narrower on a smaller window, and the
 * window's whole height. The device drawn inside is scaled to fit it, so a web page is drawn smaller than it is.
 */
const PREVIEW_WIDTH = 960;

// The page and its companion as one (D-115) ---------------------------------------------------------------------
const anyDirty = computed(() => props.editor.dirty || !!props.companion?.dirty);
const busy = computed(() => props.editor.saving || props.editor.applying || !!props.companion?.saving || !!props.companion?.applying);
/** The companion has something to apply: its own pending changes, or unsaved edits of an ACTIVE one. */
const companionPending = computed(() => !!props.companion?.usesWorkingCopy && (!!props.companion.workingCopy || props.companion.dirty));

/** Save: the page's Resource, then its companion; a refused first save stops there, with its message shown. */
async function saveAll() {
  if (props.editor.dirty) {
    await props.editor.save();
    if (props.editor.dirty) return;
  }
  if (props.companion?.dirty) await props.companion.save();
}

/** Apply changes: one confirmation, then each editor's pending changes; a DRAFT companion is saved instead. */
async function applyAll() {
  const confirmed = await askConfirm({
    title: `Apply the changes to ${props.title}?`,
    body: "Visitors see the changes on their next refresh of the app.",
    confirmLabel: "Apply changes",
    cancelLabel: "Keep editing",
  });
  if (!confirmed) return;
  if (props.editor.workingCopy || props.editor.dirty) {
    await props.editor.applyChanges(props.title, { confirmed: true });
    if (props.editor.workingCopy || props.editor.dirty) return;
  }
  const c = props.companion;
  if (!c) return;
  if (companionPending.value) await c.applyChanges(props.companionTitle ?? props.title, { confirmed: true });
  else if (c.dirty) await c.save();
}

/** Status buttons: activating also activates a DRAFT companion; nothing changes status with unsaved work. */
async function requestStatus(target: "ACTIVE" | "DRAFT" | "ARCHIVED") {
  if (props.companion?.dirty && !props.editor.dirty) {
    showToast("Save first", "Save or undo your changes before changing the status.", "warning");
    return;
  }
  if (target !== "ACTIVE") return props.editor.requestTransition(target);
  if (props.editor.dirty) return props.editor.requestTransition(target);
  await props.editor.transition("ACTIVE");
  const c = props.companion;
  if (props.editor.resource?.status === "ACTIVE" && c?.resource?.status === "DRAFT") await c.transition("ACTIVE");
}

const editor = computed(() => props.editor);
const kind = computed(() => props.editor.kind);

// Section › current Resource (D-058); the Resource's crumb waits for it to load, so no placeholder title flashes.
// The pinned head (D-078): breadcrumb, title, status and the main action stay in sight while the form scrolls.
const pinnedHead = ref<HTMLElement | null>(null);
const { stuck: pinnedStuck } = usePinnedHead(pinnedHead);

const crumbs = computed<Crumb[]>(() =>
  props.editor.resource ? [{ label: props.backLabel, to: props.backTo }, { label: props.title }] : [{ label: props.backLabel, to: props.backTo }],
);

const statusText = computed(() => {
  switch (editor.value.resource?.status) {
    case "DRAFT":
      return `Draft: only authors see it. ${props.activationHint}`;
    case "ACTIVE":
      // The plain ACTIVE case says nothing the status chip does not (D-100).
      return editor.value.workingCopy
        ? "Active: visitors see the live version. Your pending changes reach them only when you apply them."
        : "";
    default:
      return "Archived: hidden from visitors and from the default lists.";
  }
});

const confirmCopy = computed(() =>
  editor.value.confirmTarget === "ARCHIVED"
    ? {
        heading: `Archive ${props.title}?`,
        body: `An archived ${kind.value} leaves the visitor app and the default lists. Restoring it makes it a draft again.${discardNote.value}`,
        action: "Archive",
      }
    : {
        heading: `Deactivate ${props.title}?`,
        body: `Visitors stop seeing it on their next refresh. It becomes a draft you can edit.${discardNote.value}`,
        action: "Deactivate",
      },
);
/** The language's display name for a readiness item, from the Translations panel's list when given. */
function languageName(code: string): string {
  return props.translations?.find((s) => s.language.languageCode === code)?.language.displayName ?? code;
}

const discardNote = computed(() => (editor.value.workingCopy ? " Its pending changes are discarded." : ""));

/** The last editor of the copy; a name needs the Audit Events of backend Milestone 7 (backend G-034). */
const copyAuthor = computed(() => {
  const copy = editor.value.workingCopy;
  if (!copy) return "";
  return copy.updatedBySubject === session.user?.subject ? "you" : "another author";
});


const noLink = () => null;

/** The editor's subtitle, such as "Point of interest"; the version shows in Status and visibility only (D-100). */
const meta = computed(() => props.subtitle);

/** The pending-changes chip of the head, while a working copy exists. */
const pendingChip = computed(() => {
  const copy = editor.value.workingCopy;
  return copy ? `Pending changes · edited by ${copyAuthor.value}, ${formatDate(copy.updatedAt)}` : undefined;
});

// What needs attention (D-100): a count and a button; the items open in a dialog, as on the Dashboard (D-097).
const attentionOpen = ref(false);
const blockingCount = computed(() => props.editor.readiness.filter((i) => i.blocking).length);
const warningCount = computed(() => props.editor.readiness.length - blockingCount.value);
const attentionLabel = computed(() => {
  const parts = [];
  if (blockingCount.value) parts.push(`${blockingCount.value} blocking`);
  if (warningCount.value) parts.push(`${warningCount.value} ${warningCount.value === 1 ? "warning" : "warnings"}`);
  return `Review ${parts.join(" and ")}`;
});
/** Closes the dialog and takes the author to the field the item is about. */
function fixIssue(path: string, languageCode: string | null) {
  attentionOpen.value = false;
  props.editor.focusField(path, languageCode);
}

// Used in -----------------------------------------------------------------------------------------------------
// The where-used list (`GET .../references`) the archive check already reads, shown as the prototype's last card.

const usedIn = ref<ResourceReference[] | null>(null);
watch(
  () => [editor.value.resource?.id, editor.value.resource?.version, editor.value.resource?.status, editor.value.loadReferences] as const,
  async ([id], _old, onCleanup) => {
    let stale = false;
    onCleanup(() => (stale = true));
    const load = editor.value.loadReferences;
    if (!id || !load) {
      usedIn.value = null;
      return;
    }
    try {
      const found = await load();
      if (!stale) usedIn.value = found;
    } catch {
      if (!stale) usedIn.value = null;
    }
  },
  { immediate: true },
);
const kindLabel = referenceKindLabel;

const readinessAnnouncement = computed(() => {
  if (props.editor.resource?.status !== "ACTIVE") return "";
  const items = props.editor.readiness;
  if (!items.length) return `Nothing needs attention: visitors see a complete ${kind.value}.`;
  const blocking = items.filter((i) => i.blocking).length;
  return `${items.length} ${items.length === 1 ? "thing needs" : "things need"} attention, ${blocking} blocking.`;
});
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <!-- The breadcrumb, the title, its status and the main action stay pinned while the form scrolls (D-078). -->
    <div ref="pinnedHead" :class="[PINNED_HEAD_CLASS, 'mb-5 pb-3', pinnedStuck ? PINNED_HEAD_STUCK_CLASS : 'border-b border-transparent']">
      <AppBreadcrumbs :items="crumbs" />
      <PageHead
        v-if="!(editor.loading || pending) && !editor.loadError && editor.resource"
        :pinned="false"
        :title="title"
        :subtitle="meta"
        :status="editor.resource.status"
        :pending="pendingChip"
        class="!mb-0"
      >
        <template #actions>
          <span v-if="anyDirty" class="text-xs font-semibold text-[#855400]">Unsaved changes</span>
          <!-- Next to the main action (D-112), so the pop-up opens near the top with room for the first screen. -->
          <Button
            v-if="preview"
            variant="outline"
            aria-haspopup="dialog"
            :aria-expanded="previewOpen"
            @click="previewOpen = true"
          >
            <span aria-hidden="true">⧉</span> Preview in app
          </Button>
          <Button
            v-if="editor.usesWorkingCopy"
            :disabled="(!editor.workingCopy && !anyDirty && !companionPending) || busy || connection.offline"
            @click="companion ? applyAll() : editor.applyChanges(title)"
          >
            {{ editor.applying || companion?.applying ? "Applying…" : "Apply changes" }}
          </Button>
          <Button v-else :disabled="!anyDirty || (editor.dirty && !editor.editable) || busy || connection.offline" @click="saveAll()">
            {{ editor.saving || companion?.saving ? "Saving…" : "Save" }}
          </Button>
        </template>
      </PageHead>
    </div>

    <div v-if="editor.loading || pending" class="animate-skeleton" role="status" aria-busy="true" :aria-label="`Loading ${kind}`">
      <div class="mb-6 flex flex-col gap-2.5">
        <div class="h-[1.5625rem] w-[min(55%,21.25rem)] rounded-md bg-[#dcdde2]"></div>
        <div class="h-3 w-[min(78%,32.5rem)] rounded bg-[#e6e7eb]"></div>
      </div>
      <div class="h-64 rounded-lg border bg-card"></div>
    </div>

    <div
      v-else-if="editor.loadError || !editor.resource"
      role="alert"
      class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4"
    >
      <strong class="block text-sm font-bold text-destructive">
        {{
          editor.loadError?.status === 404
            ? `This ${kind} does not exist in the Project`
            : editor.loadError?.platformUnavailable
              ? "The UNICHE platform is not reachable"
              : `The ${kind} could not be loaded`
        }}
      </strong>
      <p v-if="editor.loadError && editor.loadError.status !== 404" class="mt-1 text-sm text-gray-700">{{ editor.loadError.message }}</p>
      <p v-if="editor.loadError?.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ editor.loadError.requestId }}</p>
      <Button v-if="editor.loadError?.status !== 404" variant="outline" size="sm" class="mt-3" @click="editor.load()">Try again</Button>
    </div>

    <template v-else>
      <div>

      <div
        v-if="editor.pendingDraft"
        role="status"
        class="mb-5 flex flex-wrap items-center gap-3.5 rounded-lg border-l-[3px] border-l-primary bg-[rgba(76,29,139,0.06)] px-4 py-3.5 text-sm"
      >
        <span class="text-base" aria-hidden="true">↺</span>
        <div class="min-w-[min(100%,16.25rem)] flex-1">
          <strong class="mb-0.5 block text-sm font-bold">Unsaved changes from {{ formatDate(editor.pendingDraft.savedAt) }} are kept in this browser</strong>
          <span class="text-gray-700">
            {{
              editor.draftOutdated
                ? `The ${kind} has changed since then: restore them only if you still want them, and check before saving.`
                : "Restore them to carry on where you left off, or discard them."
            }}
          </span>
        </div>
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-primary disabled:opacity-50"
            :disabled="!editor.editable"
            @click="editor.restoreDraft()"
          >
            Restore
          </button>
          <button
            type="button"
            class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-destructive"
            @click="editor.discardDraft()"
          >
            Discard
          </button>
        </div>
      </div>

      <div
        v-if="editor.usesWorkingCopy && (editor.workingCopy || editor.dirty)"
        role="status"
        class="mb-5 flex flex-wrap items-center gap-3.5 rounded-lg border-l-[3px] border-l-[#855400] bg-[rgba(154,98,0,0.07)] px-4 py-3.5 text-sm"
      >
        <span class="text-base" aria-hidden="true">✎</span>
        <div class="min-w-[min(100%,16.25rem)] flex-1">
          <strong class="mb-0.5 block text-sm font-bold">You are editing a working copy</strong>
          <span class="text-gray-700">
            {{
              editor.workingCopy
                ? `Pending changes saved ${formatDate(editor.workingCopy.updatedAt)} by ${copyAuthor}. Visitors see the live version until you apply them.`
                : "Not saved yet. Visitors see the live version until you apply the changes."
            }}
          </span>
        </div>
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-[#855400] disabled:opacity-50"
            :disabled="!editor.dirty || editor.saving || editor.applying || connection.offline"
            @click="editor.save()"
          >
            {{ editor.saving ? "Saving…" : "Save draft" }}
          </button>
          <button
            type="button"
            class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-destructive disabled:opacity-50"
            :disabled="editor.saving || editor.applying || connection.offline"
            @click="editor.discardChanges(title)"
          >
            Discard changes
          </button>
        </div>
      </div>

      <div
        v-if="!editor.editable"
        class="mb-5 flex flex-wrap items-center gap-3.5 rounded-lg border-l-[3px] border-l-[#855400] bg-[rgba(154,98,0,0.07)] px-4 py-3.5 text-sm"
      >
        <span class="text-base" aria-hidden="true">✎</span>
        <div class="min-w-[min(100%,16.25rem)] flex-1">
          <strong class="mb-0.5 block text-sm font-bold">
            {{ editor.resource.status === "ACTIVE" ? `This ${kind} is ACTIVE and visible to visitors` : `This ${kind} is archived` }}
          </strong>
          <span class="text-gray-700">
            {{
              editor.resource.status === "ACTIVE"
                ? "Editing it through pending changes is not available yet. Deactivate it to edit it as a draft."
                : "Restore it to edit it as a draft."
            }}
          </span>
        </div>
        <button
          type="button"
          class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-[#855400]"
          :disabled="editor.transitioning || connection.offline"
          @click="requestStatus('DRAFT')"
        >
          {{ editor.resource.status === "ACTIVE" ? "Deactivate" : "Restore" }}
        </button>
      </div>

      <!-- Save and apply progress for screen readers; completion comes as a toast (`14` §4, D-042). -->
      <p class="sr-only" role="status">{{ editor.saving ? "Saving…" : editor.applying ? "Applying the changes…" : "" }}</p>

      <div v-if="editor.summary" role="alert" data-error-summary tabindex="-1" class="mb-5 max-w-[47.5rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
        <strong class="mb-2 block text-sm font-bold text-destructive">{{ editor.summary.title }}</strong>
        <ul class="flex flex-col gap-1.5">
          <li v-for="item in editor.summary.items" :key="item.text" class="text-sm text-destructive">
            <!-- Each error links to its field (`14` §4, DECISIONS.md D-042). -->
            <button
              v-if="item.path"
              type="button"
              class="text-left text-destructive underline underline-offset-2 hover:no-underline"
              @click="editor.focusField(item.path)"
            >
              {{ item.text }}
            </button>
            <template v-else>{{ item.text }}</template>
          </li>
        </ul>
        <p v-if="editor.summary.requestId" class="mt-1.5 font-mono text-xs text-muted-foreground">Request id {{ editor.summary.requestId }}</p>
      </div>

      <!-- The form fills the main area beside the 360px side column, like the list pages (D-060); below 1024px the side column follows. -->
      <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div class="flex min-w-0 flex-col gap-4">
          <slot />
        </div>

        <!-- The side column starts level with the form's first card: below the language tab row (39px) and its
             gap (18px). "Preview in app" sits in the head, next to the main action (D-112). -->
        <aside class="flex min-w-0 flex-col gap-4" :class="{ 'lg:mt-14': tabbed }">
          <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="status-heading">
            <div class="px-4 pb-1 pt-4">
              <h2 id="status-heading" class="text-xs font-extrabold uppercase tracking-[0.1em] text-gray-700">Status and visibility</h2>
            </div>
            <div class="flex flex-col gap-3 px-4 pb-4 pt-2 text-sm">
              <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
                <dt class="text-muted-foreground">Version</dt>
                <dd class="text-right font-semibold">{{ editor.resource.version }}</dd>
                <dt class="text-muted-foreground">Last updated</dt>
                <dd class="text-right font-semibold">{{ formatDate(editor.resource.updatedAt) }}</dd>
                <dt class="text-muted-foreground">Created</dt>
                <dd class="text-right">{{ formatDate(editor.resource.createdAt) }}</dd>
              </dl>
              <p v-if="statusText" class="text-xs text-gray-700">{{ statusText }}</p>
              <div class="flex flex-col gap-2">
                <button
                  v-if="editor.resource.status === 'DRAFT'"
                  type="button"
                  class="w-full rounded-full bg-primary px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white hover:opacity-90 disabled:opacity-50"
                  :disabled="editor.transitioning || connection.offline"
                  @click="requestStatus('ACTIVE')"
                >
                  Activate
                </button>
                <button
                  v-else
                  type="button"
                  class="w-full rounded-full bg-primary px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white hover:opacity-90 disabled:opacity-50"
                  :disabled="editor.transitioning || connection.offline"
                  @click="requestStatus('DRAFT')"
                >
                  {{ editor.resource.status === "ACTIVE" ? "Deactivate" : "Restore" }}
                </button>
                <button
                  v-if="editor.resource.status !== 'ARCHIVED'"
                  type="button"
                  class="w-full rounded-full border border-destructive px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-destructive hover:bg-[rgba(192,24,94,0.05)] disabled:opacity-50"
                  :disabled="editor.transitioning || connection.offline"
                  @click="requestStatus('ARCHIVED')"
                >
                  Archive
                </button>
              </div>
              <div v-if="editor.resource.status === 'ACTIVE'" class="border-t border-gray-100 pt-3">
                <h3 id="attention-heading" class="mb-1.5 text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">What needs attention</h3>
                <!-- Recomputed after every save; the change is read out (`14` §4, DECISIONS.md D-042). -->
                <p class="sr-only" aria-live="polite">{{ readinessAnnouncement }}</p>
                <p v-if="!editor.readiness.length" class="text-xs text-muted-foreground">Nothing: visitors see a complete {{ kind }}.</p>
                <div v-else class="flex flex-wrap items-center justify-between gap-2">
                  <p class="text-xs text-gray-700">
                    {{ editor.readiness.length }} {{ editor.readiness.length === 1 ? "item" : "items" }}{{ blockingCount ? `, ${blockingCount} blocking` : "" }}
                  </p>
                  <button
                    type="button"
                    class="inline-flex shrink-0 items-center rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
                    :class="blockingCount ? 'bg-[rgba(192,24,94,0.1)] text-destructive hover:bg-[rgba(192,24,94,0.16)]' : 'bg-amber-100 text-amber-900 hover:bg-amber-200'"
                    aria-haspopup="dialog"
                    @click="attentionOpen = true"
                  >
                    {{ attentionLabel }}
                  </button>
                </div>
                <AppDialog v-if="attentionOpen" title="What needs attention" width="36rem" @close="attentionOpen = false">
                  <p class="mb-3 text-sm text-gray-700">
                    {{ blockingCount
                      ? "Blocking items keep visitors from seeing it as it should. Warnings do not, but fixing them improves it."
                      : "None of these block visitors, but fixing them improves it." }}
                  </p>
                  <ul class="divide-y border-y">
                    <li
                      v-for="(issue, i) in [...editor.readiness].sort((a, b) => Number(b.blocking) - Number(a.blocking))"
                      :key="`${issue.code}-${issue.path}-${issue.languageCode}-${i}`"
                      class="flex items-start gap-3 py-2.5 text-sm"
                    >
                      <span
                        class="mt-0.5 whitespace-nowrap rounded-full px-1.5 py-px text-2xs font-extrabold uppercase tracking-[0.06em]"
                        :class="issue.blocking ? 'bg-[rgba(192,24,94,0.1)] text-destructive' : 'bg-[rgba(154,98,0,0.1)] text-[#855400]'"
                      >
                        {{ issue.blocking ? "Blocks" : "Warning" }}
                      </span>
                      <span class="min-w-0 flex-1">
                        {{ describeIssue(issue) }}
                        <span v-if="issue.languageCode" class="text-muted-foreground">({{ languageName(issue.languageCode) }})</span>
                      </span>
                      <button
                        type="button"
                        class="mt-0.5 shrink-0 text-xs font-bold uppercase tracking-[0.06em] text-primary hover:opacity-75"
                        @click="fixIssue(issue.path, issue.languageCode)"
                      >
                        Fix<span class="sr-only"> {{ describeIssue(issue) }}</span>
                      </button>
                    </li>
                  </ul>
                  <template #actions>
                    <Button variant="outline" @click="attentionOpen = false">Close</Button>
                  </template>
                </AppDialog>
              </div>
            </div>
          </section>
          <section v-if="translations?.length" class="overflow-hidden rounded-lg border bg-card" aria-labelledby="translations-heading">
            <div class="border-b px-3.5 py-2.5">
              <span id="translations-heading" class="text-xs font-extrabold uppercase tracking-[0.1em] text-gray-700">Translations</span>
            </div>
            <ul class="flex flex-col py-1.5">
              <li v-for="s in translations" :key="s.language.languageCode">
                <button
                  type="button"
                  class="flex w-full flex-wrap items-center gap-x-2.5 gap-y-0.5 px-3.5 py-1.5 text-left text-sm hover:bg-accent/40"
                  :aria-current="editor.activeLanguage === s.language.languageCode ? 'true' : undefined"
                  :title="`Edit the ${s.language.displayName} texts`"
                  @click="editor.activeLanguage = s.language.languageCode"
                >
                  <span class="h-2.5 w-2.5 flex-none rounded-full" :class="dotClass(s)" aria-hidden="true"></span>
                  <span :class="s.language.isDefault ? 'font-bold' : 'font-semibold'">{{ s.language.displayName }}</span>
                  <span v-if="s.language.isDefault" class="text-2xs text-muted-foreground">default</span>
                  <span v-if="editor.activeLanguage === s.language.languageCode" class="whitespace-nowrap text-2xs font-bold text-primary">· editing</span>
                  <span class="ml-auto whitespace-nowrap text-xs" :class="s.filled === 0 ? 'text-destructive' : 'text-muted-foreground'">
                    {{ languageProgress(s) }}
                  </span>
                </button>
              </li>
            </ul>
          </section>
          <section v-if="usedIn" class="overflow-hidden rounded-lg border bg-card" aria-labelledby="used-in-heading">
            <div class="px-4 pb-1 pt-4">
              <h2 id="used-in-heading" class="text-xs font-extrabold uppercase tracking-[0.1em] text-gray-700">
                Used in ({{ usedIn.length }})
              </h2>
            </div>
            <p v-if="!usedIn.length" class="px-4 pb-4 pt-1 text-xs text-muted-foreground">Not used anywhere yet.</p>
            <ul v-else class="flex flex-col gap-1.5 px-4 pb-4 pt-1 text-sm">
              <li v-for="r in usedIn" :key="`${r.resourceType}-${r.resourceId}`">
                <RouterLink
                  v-if="referenceLink?.(r)"
                  :to="referenceLink(r)!"
                  class="text-primary no-underline hover:opacity-75"
                >
                  {{ r.title }}
                </RouterLink>
                <span v-else>{{ r.title }}</span>
                <span class="text-muted-foreground"> · {{ kindLabel(r.resourceType) }}</span>
              </li>
            </ul>
          </section>
          <slot name="aside" />
        </aside>
      </div>
      </div>
    </template>

    <StatusChangeDialog
      v-if="editor.confirmTarget && editor.resource"
      :heading="confirmCopy.heading"
      :body="confirmCopy.body"
      :action-label="confirmCopy.action"
      :danger="editor.confirmTarget === 'ARCHIVED'"
      :busy="editor.transitioning"
      :load-references="editor.loadReferences"
      :blocked-by="editor.blockedBy"
      :link-for="referenceLink ?? noLink"
      @close="editor.confirmTarget = null"
      @confirm="editor.transition(editor.confirmTarget!)"
    />

    <!-- "Preview in app" as the prototype's pop-up card below its button, Close in the card's header (D-056, D-059);
         Escape or a click outside closes it, and focus returns to the button. -->
    <AppDialog
      v-if="previewOpen && preview"
      :title="`Preview in app: ${title}`"
      popover
      :popover-width="PREVIEW_WIDTH"
      popover-tall
      @close="previewOpen = false"
    >
      <ResourcePreview
        :model="preview"
        :dirty="editor.dirty"
        @close="previewOpen = false"
      />
    </AppDialog>

    <EditorDialogs :editor="editor" :title="title" />
    <EditorDialogs v-if="companion" :editor="companion" :title="companionTitle ?? companion.kind" />
  </main>
</template>
