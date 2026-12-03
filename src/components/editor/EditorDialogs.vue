<script setup lang="ts">
/**
 * The save and apply conflict dialogs of one Resource editor (D-024, D-037), moved out of `EditorShell` so a page with
 * a companion editor (a Spatial Area's map or floor plan, D-115) shows them for both.
 */
import AppDialog from "@/components/AppDialog.vue";
import type { EditableResource, ResourceEditor } from "@/workspace/useResourceEditor";

defineProps<{ editor: ResourceEditor<EditableResource>; title: string }>();

/** A conflicting value as one short line: text as is, lists by their size, anything else as JSON. */
function conflictValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "(empty)";
  if (Array.isArray(value)) return value.length === 1 ? "1 item" : `${value.length} items`;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 120 ? `${text.slice(0, 117)}…` : text;
}
</script>

<template>
    <AppDialog
      v-if="editor.applyConflict"
      :title="`${title} changed since your pending changes were started`"
      width="40rem"
      :busy="editor.saving || editor.applying"
      @close="editor.applyConflict = null"
    >
      <p class="text-sm text-gray-700">
        Someone else applied changes to this {{ editor.kind }}. Choose, field by field, whether to keep yours or the current
        value. Your choices are saved as pending changes on the current version; apply them again when ready.
      </p>
      <p v-if="!editor.applyConflict.fields.length" class="mt-3 text-sm text-gray-700">
        No field differs: saving reopens your pending changes on the current version.
      </p>
      <fieldset v-for="field in editor.applyConflict.fields" :key="field.path" class="mt-3 rounded-md border px-3 py-2.5">
        <legend class="px-1 text-xs font-bold">{{ editor.describePath(field.path) }}</legend>
        <label class="flex items-start gap-2 py-1 text-sm">
          <input v-model="field.choice" type="radio" value="mine" class="mt-0.5" />
          <span><span class="font-semibold">Mine:</span> {{ conflictValue(field.mine) }}</span>
        </label>
        <label class="flex items-start gap-2 py-1 text-sm">
          <input v-model="field.choice" type="radio" value="current" class="mt-0.5" />
          <span><span class="font-semibold">Current:</span> {{ conflictValue(field.current) }}</span>
        </label>
      </fieldset>
      <template #actions>
        <button type="button" class="dialog-secondary" :disabled="editor.saving || editor.applying" @click="editor.discardChanges(title)">
          Discard my changes
        </button>
        <button type="button" class="dialog-primary bg-primary" :disabled="editor.saving || editor.applying" @click="editor.resolveApplyConflict()">
          Save my choices
        </button>
      </template>
    </AppDialog>

    <AppDialog
      v-if="editor.conflict"
      :title="`Someone else changed this ${editor.kind}`"
      :width="editor.saveConflict ? '40rem' : '35rem'"
      :busy="editor.saving"
      @close="editor.closeConflict()"
    >
      <template v-if="editor.saveConflict">
        <p class="text-sm text-gray-700">
          It was saved by someone else while you were editing (it is now version {{ editor.saveConflict.current.version }}).
          Choose, field by field, whether to keep yours or the current value, then save on top of their version.
        </p>
        <p v-if="!editor.saveConflict.fields.length" class="mt-3 text-sm text-gray-700">
          No field you can edit differs: saving puts your values on top of their version.
        </p>
        <fieldset v-for="field in editor.saveConflict.fields" :key="field.path" class="mt-3 rounded-md border px-3 py-2.5">
          <legend class="px-1 text-xs font-bold">{{ editor.describePath(field.path) }}</legend>
          <label class="flex items-start gap-2 py-1 text-sm">
            <input v-model="field.choice" type="radio" value="mine" class="mt-0.5" />
            <span><span class="font-semibold">Mine:</span> {{ conflictValue(field.mine) }}</span>
          </label>
          <label class="flex items-start gap-2 py-1 text-sm">
            <input v-model="field.choice" type="radio" value="current" class="mt-0.5" />
            <span><span class="font-semibold">Current:</span> {{ conflictValue(field.current) }}</span>
          </label>
        </fieldset>
      </template>
      <p v-else class="text-sm text-gray-700">
        It was saved by someone else while you were editing
        {{ editor.conflict.currentVersion !== null ? `(it is now version ${editor.conflict.currentVersion})` : "" }}. Reload to
        see their version and lose your changes, or keep your changes and save them over theirs.
      </p>
      <template #actions>
        <button type="button" class="dialog-secondary" :disabled="editor.saving" @click="editor.reloadDiscardingChanges()">
          Reload their version
        </button>
        <button
          v-if="editor.saveConflict"
          type="button"
          class="dialog-primary bg-primary"
          :disabled="editor.saving"
          @click="editor.resolveSaveConflict()"
        >
          {{ editor.saveConflict.fields.length ? "Save my choices" : "Save on top" }}
        </button>
        <button
          v-else-if="editor.conflict.currentVersion !== null"
          type="button"
          class="dialog-primary bg-primary"
          :disabled="editor.saving"
          @click="editor.overwrite()"
        >
          Keep my changes
        </button>
      </template>
    </AppDialog>
</template>
