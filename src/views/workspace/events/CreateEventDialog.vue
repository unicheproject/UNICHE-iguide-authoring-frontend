<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppDialog from "@/components/AppDialog.vue";
import { SLUG_PATTERN, slugify } from "@/lib/format";
import { ApiError } from "@/platform/api";
import type { ProjectLanguage } from "@/platform/languages";
import { createEvent, type CmsEvent } from "@/platform/events";
import { useFocusOnErrors } from "@/lib/focus";

const props = defineProps<{ projectId: string; defaultLanguage: ProjectLanguage }>();
const emit = defineEmits<{ close: []; created: [event: CmsEvent] }>();

const title = ref("");
/** Made from the title, always lowercase; never edited (DECISIONS.md D-076). */
const slug = computed(() => slugify(title.value));
const submitting = ref(false);
const errors = ref<Record<string, string>>({});
useFocusOnErrors(errors);
const formError = ref<string | null>(null);

// A new title makes a new slug, so a "slug already used" message no longer applies.
watch(title, () => {
  if (errors.value.slug) errors.value = { ...errors.value, slug: "" };
});

const titleLabel = computed(() => `Title · ${props.defaultLanguage.displayName}`);

async function submit() {
  errors.value = {};
  formError.value = null;
  if (!title.value.trim()) errors.value.title = "Enter a title in the default language.";
  else if (!SLUG_PATTERN.test(slug.value)) errors.value.slug = "The title needs at least one letter or digit to make the slug from.";
  if (Object.values(errors.value).some(Boolean)) return;

  submitting.value = true;
  try {
    emit("created", await createEvent(props.projectId, { title: title.value.trim(), slug: slug.value }));
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "DUPLICATE_VALUE") {
      errors.value = { slug: `Another event already uses the slug ${slug.value}. Choose a different title.` };
    } else if (e.status === 422 || e.status === 400) {
      const byField = e.fieldMessages();
      errors.value = byField;
      formError.value = byField[""] ?? (Object.keys(byField).length ? null : e.message);
    } else {
      formError.value = e.platformUnavailable ? "The UNICHE platform is not reachable. Nothing was created." : e.message;
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AppDialog title="New event" :busy="submitting" @close="emit('close')">
    <p class="mb-4 text-sm text-gray-700">
      The event starts as a draft without dates. Add its occurrences in the editor, then activate it.
    </p>
    <form id="create-event-form" novalidate class="flex flex-col gap-4" @submit.prevent="submit">
      <p v-if="formError" role="alert" class="text-sm font-semibold text-destructive">{{ formError }}</p>

      <div class="flex flex-col gap-1.5">
        <label for="event-title" class="field-label">{{ titleLabel }}</label>
        <input
          id="event-title"
          v-model="title"
          type="text"
          autocomplete="off"
          :dir="defaultLanguage.direction.toLowerCase()"
          :lang="defaultLanguage.languageCode"
          class="field-input"
          :aria-describedby="[errors.title ? 'err-CreateEventDialog-1' : '', 'event-slug', 'event-slug-help'].filter(Boolean).join(' ')"
          :class="{ invalid: errors.title || errors.slug }"
          :aria-invalid="!!errors.title || !!errors.slug"
        />
        <span v-if="errors.title" id="err-CreateEventDialog-1" class="text-xs font-semibold text-destructive">⚠ {{ errors.title }}</span>
        <!-- The slug is made from the title and cannot be edited (DECISIONS.md D-076). -->
        <p id="event-slug" class="flex flex-wrap items-baseline gap-x-2 text-xs">
          <span class="font-semibold text-gray-700">Slug</span>
          <span class="break-all font-mono lowercase" :class="slug ? 'text-foreground' : 'text-muted-foreground'">{{ slug || "made from the title" }}</span>
        </p>
        <span v-if="errors.slug" id="event-slug-help" class="text-xs font-semibold text-destructive">⚠ {{ errors.slug }}</span>
        <span v-else id="event-slug-help" class="text-xs text-muted-foreground">Made from the title. Used in URLs and QR targets.</span>
      </div>
    </form>

    <template #actions>
      <button
        type="button"
        class="rounded-full border bg-muted px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-gray-700"
        :disabled="submitting"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="create-event-form"
        class="rounded-full bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-60"
        :disabled="submitting"
      >
        {{ submitting ? "Creating…" : "Create event" }}
      </button>
    </template>
  </AppDialog>
</template>

<style scoped>
.field-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #374151;
}
.field-input {
  width: 100%;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  background: #fff;
  padding: 0.625rem 0.75rem;
  font-size: 0.875rem;
}
.field-input:focus {
  border-color: #4c1d8b;
  outline: none;
}
.field-input.invalid {
  border-color: #c0185e;
}
</style>
