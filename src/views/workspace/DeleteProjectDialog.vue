<script setup lang="ts">
/**
 * Confirms deleting the open Project by typing its name (DECISIONS.md D-069). The dialog stays open while the request
 * runs and shows its error; a `404` means the Project is already gone, which the caller handles as deleted.
 */
import { computed, ref } from "vue";
import AppDialog from "@/components/AppDialog.vue";
import { ApiError } from "@/platform/api";
import { deleteProject, type Project } from "@/platform/catalogue";

const props = defineProps<{ project: Project }>();
const emit = defineEmits<{ close: []; deleted: [] }>();

const typed = ref("");
const deleting = ref(false);
const error = ref<{ message: string; requestId: string | null } | null>(null);

const matches = computed(() => typed.value.trim() === props.project.name.trim());

async function submit() {
  if (!matches.value || deleting.value) return;
  deleting.value = true;
  error.value = null;
  try {
    await deleteProject(props.project.id);
    emit("deleted");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 404) {
      emit("deleted");
      return;
    }
    error.value = {
      message: e.platformUnavailable
        ? "The UNICHE platform is not reachable. The Project was not deleted."
        : e.status === 403
          ? "Only a manager of the organisation can delete this Project."
          : e.message,
      requestId: e.requestId ?? null,
    };
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <AppDialog title="Delete this project?" width="30rem" :busy="deleting" @close="emit('close')">
    <form id="delete-project-form" novalidate class="flex flex-col gap-4" @submit.prevent="submit">
      <div class="flex flex-col gap-2 text-sm text-gray-700">
        <p>
          <strong class="font-bold text-foreground">{{ project.name }}</strong> will be deleted in the UNICHE Catalogue.
          The visitor app stops being served at once.
        </p>
        <p>
          Its content is kept, but you cannot undo this yourself: only a platform administrator can restore the Project,
          from the Platform Portal.
        </p>
      </div>

      <div v-if="error" role="alert" class="text-sm font-semibold text-destructive">
        {{ error.message }}
        <span v-if="error.requestId" class="mt-0.5 block font-mono text-xs font-normal text-muted-foreground">
          Request id {{ error.requestId }}
        </span>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="delete-project-name" class="field-label">Type the project name to confirm</label>
        <input
          id="delete-project-name"
          v-model="typed"
          type="text"
          autocomplete="off"
          spellcheck="false"
          class="field-input"
          aria-describedby="delete-project-name-help"
          :disabled="deleting"
        />
        <span id="delete-project-name-help" class="text-xs text-muted-foreground">{{ project.name }}</span>
      </div>
    </form>

    <template #actions>
      <button
        type="button"
        class="rounded-full border bg-muted px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-gray-700"
        :disabled="deleting"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="delete-project-form"
        class="rounded-full bg-destructive px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-60"
        :disabled="!matches || deleting"
      >
        {{ deleting ? "Deleting…" : "Delete project" }}
      </button>
    </template>
  </AppDialog>
</template>
