<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppDialog from "@/components/AppDialog.vue";
import { SLUG_PATTERN, slugify } from "@/lib/format";
import { ApiError } from "@/platform/api";
import type { ProjectLanguage } from "@/platform/languages";
import { createPoi, POI_CODE_PATTERN, type Poi } from "@/platform/pois";
import type { PlaceOption } from "../places/placeTree";
import { useFocusOnErrors } from "@/lib/focus";

const props = defineProps<{
  projectId: string;
  defaultLanguage: ProjectLanguage;
  placeOptions: PlaceOption[];
}>();
const emit = defineEmits<{ close: []; created: [poi: Poi] }>();

const title = ref("");
const placeId = ref("");
const code = ref("");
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
  const trimmedCode = code.value.trim();
  if (!title.value.trim()) errors.value.title = "Enter a title in the default language.";
  else if (!SLUG_PATTERN.test(slug.value)) errors.value.slug = "The title needs at least one letter or digit to make the slug from.";
  if (trimmedCode && (trimmedCode.length > 32 || !POI_CODE_PATTERN.test(trimmedCode))) {
    errors.value.code = "Letters, digits, and single hyphens, at most 32 characters, for example KN-001.";
  }
  if (Object.values(errors.value).some(Boolean)) return;

  submitting.value = true;
  try {
    const poi = await createPoi(props.projectId, {
      title: title.value.trim(),
      slug: slug.value,
      placeId: placeId.value || null,
      code: trimmedCode || null,
    });
    emit("created", poi);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "DUPLICATE_VALUE") {
      const field = Object.keys(e.fieldMessages())[0] ?? "slug";
      errors.value = {
        [field]: field === "code" ? "Another point of interest already uses this exhibit code." : `Another point of interest already uses the slug ${slug.value}. Choose a different title.`,
      };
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
  <AppDialog title="New point of interest" :busy="submitting" @close="emit('close')">
    <p class="mb-4 text-sm text-gray-700">
      It starts as a draft. Visitors see it once it is complete and you activate it.
    </p>
    <form id="create-poi-form" novalidate class="flex flex-col gap-4" @submit.prevent="submit">
      <p v-if="formError" role="alert" class="text-sm font-semibold text-destructive">{{ formError }}</p>

      <div class="flex flex-col gap-1.5">
        <label for="poi-title" class="field-label">{{ titleLabel }}</label>
        <input
          id="poi-title"
          v-model="title"
          type="text"
          autocomplete="off"
          :dir="defaultLanguage.direction.toLowerCase()"
          :lang="defaultLanguage.languageCode"
          class="field-input"
          :aria-describedby="[errors.title ? 'err-CreatePoiDialog-1' : '', 'poi-slug', 'poi-slug-help'].filter(Boolean).join(' ')"
          :class="{ invalid: errors.title || errors.slug }"
          :aria-invalid="!!errors.title || !!errors.slug"
        />
        <span v-if="errors.title" id="err-CreatePoiDialog-1" class="text-xs font-semibold text-destructive">⚠ {{ errors.title }}</span>
        <!-- The slug is made from the title and cannot be edited (DECISIONS.md D-076). -->
        <p id="poi-slug" class="flex flex-wrap items-baseline gap-x-2 text-xs">
          <span class="font-semibold text-gray-700">Slug</span>
          <span class="break-all font-mono lowercase" :class="slug ? 'text-foreground' : 'text-muted-foreground'">{{ slug || "made from the title" }}</span>
        </p>
        <span v-if="errors.slug" id="poi-slug-help" class="text-xs font-semibold text-destructive">⚠ {{ errors.slug }}</span>
        <span v-else id="poi-slug-help" class="text-xs text-muted-foreground">Made from the title. Used in URLs and QR targets.</span>
      </div>

      <div class="flex gap-3">
        <div class="flex flex-[2] flex-col gap-1.5">
          <label for="poi-place" class="field-label">Place</label>
          <select id="poi-place" v-model="placeId" class="field-input" :aria-invalid="errors.placeId ? 'true' : undefined" :aria-describedby="errors.placeId ? 'err-CreatePoiDialog-2' : undefined" :class="{ invalid: errors.placeId }">
            <option value="">Not inside a Place</option>
            <option v-for="o in placeOptions" :key="o.id" :value="o.id">{{ o.label }}</option>
          </select>
          <span v-if="errors.placeId" id="err-CreatePoiDialog-2" class="text-xs font-semibold text-destructive">⚠ {{ errors.placeId }}</span>
        </div>
        <div class="flex flex-1 flex-col gap-1.5">
          <label for="poi-code" class="field-label">Exhibit code</label>
          <input
            id="poi-code"
            v-model="code"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="KN-001"
            class="field-input font-mono text-sm"
            :aria-invalid="errors.code ? 'true' : undefined"
            :aria-describedby="errors.code ? 'err-CreatePoiDialog-3' : undefined"
            :class="{ invalid: errors.code }"
          />
          <span v-if="errors.code" id="err-CreatePoiDialog-3" class="text-xs font-semibold text-destructive">⚠ {{ errors.code }}</span>
        </div>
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
        form="create-poi-form"
        class="rounded-full bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-60"
        :disabled="submitting"
      >
        {{ submitting ? "Creating…" : "Create" }}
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
