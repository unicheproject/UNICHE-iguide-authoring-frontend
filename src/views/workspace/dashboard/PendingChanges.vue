<script setup lang="ts">
/**
 * "Waiting for you to apply" (`12` §3 Dashboard, D-070): ACTIVE Resources with a working copy, applied or discarded
 * here. Who last edited waits for audit events (backend G-034), so a row says the kind and when.
 */
import { reactive } from "vue";
import { RouterLink } from "vue-router";
import { Button } from "@/components/ui/button";
import { relativeTime } from "@/lib/format";
import { ApiError } from "@/platform/api";
import { applyWorkingCopy, discardWorkingCopy, type WorkingCopyKind } from "@/platform/workingCopies";
import { askConfirm } from "@/stores/confirm";
import { showToast } from "@/stores/toast";
import { editorLocation, KINDS, type TranslationItem } from "@/workspace/translationCatalog";

const props = defineProps<{ projectId: string; items: TranslationItem[] }>();
const emit = defineEmits<{ changed: [] }>();

const busy = reactive<Record<string, "apply" | "discard" | undefined>>({});
const errors = reactive<Record<string, { message: string; requestId: string | null } | undefined>>({});

const noun = (item: TranslationItem) => {
  const n = KINDS.find((k) => k.kind === item.kind)?.noun ?? "item";
  return n.charAt(0).toUpperCase() + n.slice(1);
};

async function run(item: TranslationItem, action: "apply" | "discard") {
  if (busy[item.id]) return;
  if (
    action === "discard" &&
    !(await askConfirm({
      title: "Discard these changes?",
      body: `The pending changes to “${item.title}” are deleted. Visitors keep seeing the live version.`,
      confirmLabel: "Discard changes",
      cancelLabel: "Keep changes",
      danger: true,
    }))
  ) {
    return;
  }
  busy[item.id] = action;
  errors[item.id] = undefined;
  const kind = item.kind as WorkingCopyKind;
  try {
    if (action === "apply") await applyWorkingCopy(props.projectId, kind, item.id);
    else await discardWorkingCopy(props.projectId, kind, item.id);
    showToast(action === "apply" ? "Changes applied" : "Changes discarded", action === "apply" ? `Visitors now see the new “${item.title}”.` : `“${item.title}” is back to its live version.`);
    emit("changed");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    errors[item.id] = {
      message: e.platformUnavailable
        ? "The UNICHE platform is not reachable. Nothing changed."
        : e.status === 409
          ? "The live version changed since these edits began. Open the editor to review them."
          : e.message,
      requestId: e.requestId,
    };
  } finally {
    busy[item.id] = undefined;
  }
}
</script>

<template>
  <section class="rounded-xl border bg-card px-6 py-5" aria-labelledby="pending-heading">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 id="pending-heading" class="text-xs font-extrabold uppercase tracking-[0.1em]">
        Waiting for you to apply <span class="text-muted-foreground">({{ items.length }})</span>
      </h2>
      <p class="text-xs text-muted-foreground">Visitors keep seeing the live version until you apply.</p>
    </div>

    <ul class="mt-2 divide-y">
      <li v-for="item in items" :key="`${item.kind}-${item.id}`" class="py-3.5">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div class="min-w-0 flex-1 basis-60">
            <RouterLink
              :to="editorLocation(projectId, item)"
              class="break-words text-base font-bold text-primary no-underline hover:opacity-75"
            >
              {{ item.title }}
            </RouterLink>
            <p class="mt-0.5 text-xs text-muted-foreground">
              {{ noun(item) }}<template v-if="item.workingCopyUpdatedAt"> · edited {{ relativeTime(item.workingCopyUpdatedAt) }}</template>
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <Button size="sm" :disabled="!!busy[item.id]" @click="run(item, 'apply')">
              {{ busy[item.id] === "apply" ? "Applying…" : "Apply" }}<span class="sr-only"> {{ item.title }}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              class="text-destructive hover:bg-destructive/10 hover:text-destructive"
              :disabled="!!busy[item.id]"
              @click="run(item, 'discard')"
            >
              {{ busy[item.id] === "discard" ? "Discarding…" : "Discard" }}<span class="sr-only"> {{ item.title }}</span>
            </Button>
          </div>
        </div>
        <div v-if="errors[item.id]" role="alert" class="mt-2 text-sm font-semibold text-destructive">
          {{ errors[item.id]!.message }}
          <RouterLink :to="editorLocation(projectId, item)" class="ml-1 text-primary">Open the editor</RouterLink>
          <span v-if="errors[item.id]!.requestId" class="mt-0.5 block font-mono text-xs font-normal text-muted-foreground">
            Request id {{ errors[item.id]!.requestId }}
          </span>
        </div>
      </li>
    </ul>
  </section>
</template>
