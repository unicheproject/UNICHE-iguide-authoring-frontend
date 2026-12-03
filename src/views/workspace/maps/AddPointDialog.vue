<script setup lang="ts">
/**
 * A new point of interest made from the floor plan (D-102): the author clicked where it is, and names it here. It is
 * created as a draft in the plan's linked Place, with an optional exhibit code; the plan editor then places it at the
 * spot clicked. Its texts and media are filled in its own editor afterwards.
 */
import { computed, ref } from "vue";
import AppDialog from "@/components/AppDialog.vue";
import { useFocusOnErrors } from "@/lib/focus";
import { SLUG_PATTERN, slugify } from "@/lib/format";
import { ApiError } from "@/platform/api";
import type { ProjectLanguage } from "@/platform/languages";
import { createPoi, POI_CODE_PATTERN, type Poi } from "@/platform/pois";

const props = defineProps<{
  projectId: string;
  defaultLanguage: ProjectLanguage;
  /** The plan's linked Place, which the point is created in; null leaves it outside any Place. */
  placeId: string | null;
  placeLabel: string | null;
}>();
const emit = defineEmits<{ close: []; created: [poi: Poi] }>();

const title = ref("");
const code = ref("");
/** Made from the title, as every create dialog does (D-076). */
const slug = computed(() => slugify(title.value));
const submitting = ref(false);
const errors = ref<Record<string, string>>({});
useFocusOnErrors(errors);
const formError = ref<string | null>(null);

async function submit() {
  errors.value = {};
  formError.value = null;
  const trimmedCode = code.value.trim();
  if (!title.value.trim()) errors.value.title = "Enter a title in the default language.";
  else if (!SLUG_PATTERN.test(slug.value)) errors.value.title = "The title needs at least one letter or digit.";
  if (trimmedCode && (trimmedCode.length > 32 || !POI_CODE_PATTERN.test(trimmedCode))) {
    errors.value.code = "Letters, digits, and single hyphens, at most 32 characters, for example ID-001.";
  }
  if (Object.values(errors.value).some(Boolean)) return;

  submitting.value = true;
  try {
    const poi = await createPoi(props.projectId, {
      title: title.value.trim(),
      slug: slug.value,
      placeId: props.placeId,
      code: trimmedCode || null,
    });
    emit("created", poi);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "DUPLICATE_VALUE") {
      const field = Object.keys(e.fieldMessages())[0] ?? "slug";
      if (field === "code") errors.value = { code: "Another point of interest already uses this exhibit code." };
      else errors.value = { title: "Another point of interest already has this title. Choose a different one." };
    } else if (e.status === 422 || e.status === 400) {
      const byField = e.fieldMessages();
      errors.value = { ...byField, ...(byField.slug ? { title: byField.slug } : {}) };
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
  <AppDialog title="New point on the plan" :busy="submitting" @close="emit('close')">
    <p class="mb-4 text-sm text-gray-700">
      It is created as a draft
      <template v-if="placeLabel">in <strong class="font-semibold">{{ placeLabel }}</strong></template>
      and placed where you clicked. Add its texts, images and audio in its own editor afterwards.
    </p>
    <form id="add-point-form" novalidate class="flex flex-col gap-4" @submit.prevent="submit">
      <p v-if="formError" role="alert" class="text-sm font-semibold text-destructive">{{ formError }}</p>
      <div class="flex flex-col gap-1.5">
        <label for="ap-title" class="field-label">Title · {{ defaultLanguage.displayName }}</label>
        <input
          id="ap-title"
          v-model="title"
          type="text"
          autocomplete="off"
          :dir="defaultLanguage.direction.toLowerCase()"
          :lang="defaultLanguage.languageCode"
          class="field-input"
          :class="{ invalid: errors.title }"
          :aria-invalid="!!errors.title"
          :aria-describedby="errors.title ? 'err-ap-title' : undefined"
          autofocus
        />
        <span v-if="errors.title" id="err-ap-title" class="text-xs font-semibold text-destructive">⚠ {{ errors.title }}</span>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="ap-code" class="field-label">Exhibit code <span class="font-normal text-muted-foreground">· optional</span></label>
        <input
          id="ap-code"
          v-model="code"
          type="text"
          autocomplete="off"
          placeholder="e.g. ID-001"
          class="field-input max-w-[12rem]"
          :class="{ invalid: errors.code }"
          :aria-invalid="!!errors.code"
          :aria-describedby="errors.code ? 'err-ap-code' : 'help-ap-code'"
        />
        <span v-if="errors.code" id="err-ap-code" class="text-xs font-semibold text-destructive">⚠ {{ errors.code }}</span>
        <span v-else id="help-ap-code" class="text-xs text-muted-foreground">The number visitors type, or a QR code opens.</span>
      </div>
    </form>
    <template #actions>
      <button type="button" class="rounded-full border bg-muted px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-gray-700" :disabled="submitting" @click="emit('close')">Cancel</button>
      <button type="submit" form="add-point-form" class="rounded-full bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-60" :disabled="submitting">
        {{ submitting ? "Creating…" : "Create and place" }}
      </button>
    </template>
  </AppDialog>
</template>
