<script setup lang="ts">
/**
 * Project → Settings (DECISIONS.md D-072): the Project's name (owned by the Catalogue) and its short summary (kept by
 * this tool), saved together with `PATCH /projects/{id}`; then deletion (D-069). Managers of the organisation change
 * them; anyone else reads them. Who is a manager only decides what is shown: the backend and Catalogue check the call.
 */
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import { Button } from "@/components/ui/button";
import { useFocusOnErrors } from "@/lib/focus";
import { ApiError } from "@/platform/api";
import { SUMMARY_MAX, updateProject } from "@/platform/catalogue";
import { forgetProject, managesOrganisation } from "@/stores/projects";
import { showToast } from "@/stores/toast";
import { useCurrentProject, useProjectUpdate } from "@/workspace/currentProject";
import { findSection } from "@/workspace/sections";
import DeleteProjectDialog from "./DeleteProjectDialog.vue";

const section = findSection("settings")!;
const project = useCurrentProject();
const replaceProject = useProjectUpdate();
const router = useRouter();

const canManage = computed(() => managesOrganisation(project.value.orgId));

const name = ref("");
const summary = ref("");
function reset() {
  name.value = project.value.name;
  summary.value = project.value.summary ?? "";
}
watch(() => project.value.id, reset, { immediate: true });

const dirty = computed(() => name.value.trim() !== project.value.name || summary.value.trim() !== (project.value.summary ?? ""));
const remaining = computed(() => SUMMARY_MAX - summary.value.length);

const saving = ref(false);
const errors = ref<Record<string, string>>({});
useFocusOnErrors(errors);
const formError = ref<{ message: string; requestId: string | null } | null>(null);

async function save() {
  errors.value = {};
  formError.value = null;
  if (!name.value.trim()) errors.value.name = "Enter a name. It identifies the Project in the Catalogue and in the picker.";
  if (summary.value.length > SUMMARY_MAX) errors.value.summary = `Keep the summary to ${SUMMARY_MAX} characters.`;
  if (Object.keys(errors.value).length || saving.value) return;

  saving.value = true;
  try {
    const updated = await updateProject(project.value.id, { name: name.value.trim(), summary: summary.value.trim() });
    replaceProject(updated);
    reset();
    showToast("Settings saved", "The Project's name and summary are up to date.");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 400 || e.status === 422) {
      const byField = e.fieldMessages();
      errors.value = {
        ...(byField.name ? { name: byField.name } : {}),
        ...(byField.localDescription ? { summary: byField.localDescription } : {}),
      };
      if (!Object.keys(errors.value).length) formError.value = { message: e.message, requestId: e.requestId };
    } else {
      formError.value = {
        message: e.platformUnavailable
          ? "The UNICHE platform is not reachable. Nothing was saved; try again in a moment."
          : e.status === 403
            ? "Only a manager of the organisation can rename this Project or change its summary."
            : e.message,
        requestId: e.requestId,
      };
    }
  } finally {
    saving.value = false;
  }
}

const deleteOpen = ref(false);
function onDeleted() {
  const { id, name: deletedName } = project.value;
  deleteOpen.value = false;
  forgetProject(id);
  showToast("Project deleted", `${deletedName} was deleted. A platform administrator can restore it.`);
  void router.replace({ name: "home" });
}
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle" />

    <div class="flex max-w-[47.5rem] flex-col gap-4">
      <section class="rounded-xl border bg-card px-6 py-5" aria-labelledby="general-heading">
        <h2 id="general-heading" class="text-lg font-bold">Name and summary</h2>
        <p class="mt-1 text-sm text-gray-700">
          {{
            canManage
              ? "The name is changed in the UNICHE Catalogue, so it changes everywhere the Project appears."
              : "Only a manager of the organisation can change these."
          }}
        </p>

        <form v-if="canManage" novalidate class="mt-5 flex flex-col gap-5" @submit.prevent="save">
          <div v-if="formError" role="alert" class="rounded-lg border border-destructive/40 bg-destructive/[0.04] px-4 py-3 text-sm font-semibold text-destructive">
            {{ formError.message }}
            <span v-if="formError.requestId" class="mt-0.5 block font-mono text-xs font-normal text-muted-foreground">Request id {{ formError.requestId }}</span>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="settings-name" class="field-label">Project name</label>
            <input
              id="settings-name"
              v-model="name"
              type="text"
              autocomplete="off"
              maxlength="200"
              class="field-input max-w-[28.75rem]"
              :class="{ invalid: errors.name }"
              :aria-invalid="!!errors.name"
              :aria-describedby="[errors.name ? 'settings-name-error' : '', 'settings-slug'].filter(Boolean).join(' ')"
            />
            <span v-if="errors.name" id="settings-name-error" class="text-xs font-semibold text-destructive">⚠ {{ errors.name }}</span>
            <p id="settings-slug" class="flex max-w-[28.75rem] flex-wrap items-baseline gap-x-2 text-xs">
              <span class="font-semibold text-gray-700">Slug</span>
              <span class="break-all font-mono lowercase">{{ project.slug }}</span>
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="settings-summary" class="field-label">Short summary <span class="font-medium normal-case tracking-normal text-muted-foreground">(optional)</span></label>
            <textarea
              id="settings-summary"
              v-model="summary"
              rows="3"
              :maxlength="SUMMARY_MAX"
              class="field-input resize-y"
              :class="{ invalid: errors.summary }"
              :aria-invalid="!!errors.summary"
              aria-describedby="settings-summary-help settings-summary-count"
              placeholder="An audio and kiosk guide to the Cycladic collection, for visitors of all ages."
            ></textarea>
            <div class="flex items-start justify-between gap-4 text-xs">
              <span v-if="errors.summary" id="settings-summary-help" class="font-semibold text-destructive">⚠ {{ errors.summary }}</span>
              <span v-else id="settings-summary-help" class="text-muted-foreground">One or two sentences on what this Project is, for your team in the CMS.</span>
              <span id="settings-summary-count" class="shrink-0 tabular-nums" :class="remaining < 20 ? 'font-semibold text-[#855400]' : 'text-muted-foreground'" aria-live="polite">
                {{ remaining }} left
              </span>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button type="submit" :disabled="!dirty || saving">{{ saving ? "Saving…" : "Save changes" }}</Button>
            <Button v-if="dirty && !saving" type="button" variant="ghost" @click="reset">Discard changes</Button>
          </div>
        </form>

        <dl v-else class="mt-4 flex flex-col gap-4">
          <div>
            <dt class="field-label">Project name</dt>
            <dd class="mt-0.5 text-base font-semibold">{{ project.name }}</dd>
            <dd class="mt-0.5 font-mono text-xs lowercase text-gray-700"><span class="sr-only">Slug: </span>{{ project.slug }}</dd>
          </div>
          <div>
            <dt class="field-label">Short summary</dt>
            <dd class="mt-0.5 max-w-[68ch] text-sm" :class="project.summary ? 'text-gray-700' : 'text-muted-foreground'">
              {{ project.summary ?? "No summary yet." }}
            </dd>
          </div>
        </dl>
      </section>

      <section
        v-if="canManage"
        class="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-destructive/30 bg-card px-6 py-5"
        aria-labelledby="delete-project-heading"
      >
        <div class="min-w-0 flex-1 basis-[16.25rem]">
          <h2 id="delete-project-heading" class="text-base font-bold">Delete project</h2>
          <p class="mt-0.5 max-w-[68ch] text-sm text-gray-700">
            Deletes the Project in the UNICHE Catalogue and stops the visitor app at once. Only a platform administrator
            can restore it.
          </p>
        </div>
        <button
          type="button"
          class="shrink-0 rounded-full border border-destructive bg-card px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-destructive hover:bg-destructive hover:text-white"
          @click="deleteOpen = true"
        >
          Delete project…
        </button>
      </section>
    </div>

    <DeleteProjectDialog v-if="deleteOpen" :project="project" @close="deleteOpen = false" @deleted="onDeleted" />
  </main>
</template>
