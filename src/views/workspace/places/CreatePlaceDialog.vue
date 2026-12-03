<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppDialog from "@/components/AppDialog.vue";
import { SLUG_PATTERN, slugify } from "@/lib/format";
import { ApiError } from "@/platform/api";
import type { ProjectLanguage } from "@/platform/languages";
import { createPlace, type Place, type PlaceSetting, type PlaceType } from "@/platform/places";
import type { PlaceOption } from "./placeTree";
import { useFocusOnErrors } from "@/lib/focus";

const props = defineProps<{
  projectId: string;
  defaultLanguage: ProjectLanguage;
  parentOptions: PlaceOption[];
}>();
const emit = defineEmits<{ close: []; created: [place: Place] }>();

const title = ref("");
// Two steps: whether it sits inside another place, and its title. The setting is not asked (DECISIONS.md D-057).
const sub = ref<boolean | null>(null);
const parentPlaceId = ref("");
const step2 = computed(() => sub.value === false || (sub.value === true && !!parentPlaceId.value));

function chooseLevel(subPlace: boolean) {
  sub.value = subPlace;
  parentPlaceId.value = subPlace ? parentPlaceId.value || props.parentOptions[0]?.id || "" : "";
}

/** A sub-place takes over its parent's setting, a top-level place starts outdoor; the editor's setup chooses its kind. */
const setting = computed<PlaceSetting>(() =>
  sub.value ? (props.parentOptions.find((o) => o.id === parentPlaceId.value)?.setting ?? "OUTDOOR") : "OUTDOOR",
);
const type = computed<PlaceType>(() => (setting.value === "INDOOR" ? "ROOM" : "AREA"));
/** Made from the title, always lowercase; never edited (DECISIONS.md D-075). */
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
  if (!step2.value) {
    formError.value = "Choose whether the area sits inside another one.";
    return;
  }
  if (!title.value.trim()) errors.value.title = "Enter a title in the default language.";
  else if (!SLUG_PATTERN.test(slug.value)) errors.value.slug = "The title needs at least one letter or digit to make the slug from.";
  if (Object.values(errors.value).some(Boolean)) return;

  submitting.value = true;
  try {
    const place = await createPlace(props.projectId, {
      title: title.value.trim(),
      slug: slug.value,
      type: type.value,
      setting: setting.value,
      parentPlaceId: sub.value ? parentPlaceId.value || null : null,
    });
    emit("created", place);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "DUPLICATE_VALUE") {
      errors.value = { slug: `Another area already uses the slug ${slug.value}. Choose a different title.` };
    } else if (e.status === 422 || e.status === 400) {
      const byField = e.fieldMessages();
      errors.value = byField;
      formError.value = byField[""] ?? (Object.keys(byField).length ? null : e.message);
    } else {
      formError.value = e.platformUnavailable
        ? "The UNICHE platform is not reachable. Nothing was created."
        : e.message;
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AppDialog title="New area" :busy="submitting" @close="emit('close')">
    <p class="mb-4 text-sm text-gray-700">
      The area starts as a draft. Visitors see it once it is complete and you activate it.
    </p>
    <form id="create-place-form" novalidate class="flex flex-col gap-4" @submit.prevent="submit">
      <p v-if="formError" role="alert" class="text-sm font-semibold text-destructive">{{ formError }}</p>

      <div class="flex flex-col gap-2" role="group" aria-labelledby="place-level-label">
        <span id="place-level-label" class="field-label">1 · Level</span>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="level in ([[false, 'Top-level area', 'Stands on its own'], [true, 'Inside another area', 'A floor in a building, a room on a floor…']] as const)"
            :key="String(level[0])"
            type="button"
            :disabled="level[0] && !parentOptions.length"
            :aria-pressed="sub === level[0]"
            class="flex flex-col gap-1 rounded-lg border-[1.5px] px-3.5 py-3 text-left disabled:opacity-50"
            :class="sub === level[0] ? 'border-primary bg-[#f5f0fb]' : 'border-gray-200 bg-white hover:border-primary'"
            @click="chooseLevel(level[0])"
          >
            <span class="text-sm font-bold"><span v-if="sub === level[0]" aria-hidden="true" class="text-primary">✓ </span>{{ level[1] }}</span>
            <span class="text-xs text-muted-foreground">{{ level[2] }}</span>
          </button>
        </div>
        <label v-if="sub" for="place-parent" class="field-label">Inside</label>
        <select
          v-if="sub"
          id="place-parent"
          v-model="parentPlaceId"
          class="field-input"
          :class="{ 'border-destructive': errors.parentPlaceId }"
          :aria-invalid="errors.parentPlaceId ? 'true' : undefined"
          :aria-describedby="errors.parentPlaceId ? 'place-parent-error' : undefined"
        >
          <option value="" disabled>Choose the area it is in…</option>
          <option v-for="o in parentOptions" :key="o.id" :value="o.id">{{ o.label }}</option>
        </select>
        <span v-if="errors.parentPlaceId" id="place-parent-error" class="text-xs font-semibold text-destructive">⚠ {{ errors.parentPlaceId }}</span>
      </div>

      <template v-if="step2">
        <p class="text-xs text-muted-foreground">Then, in its Area setup, choose whether it is a building, floor, room or outdoor place, and add its floor plan or map.</p>
      <div class="flex flex-col gap-1.5">
        <label for="place-title" class="field-label">2 · {{ titleLabel }}</label>
        <input
          id="place-title"
          v-model="title"
          type="text"
          autocomplete="off"
          :dir="defaultLanguage.direction.toLowerCase()"
          :lang="defaultLanguage.languageCode"
          class="field-input"
          :class="{ 'border-destructive': errors.title || errors.slug }"
          :aria-invalid="!!errors.title || !!errors.slug"
          aria-describedby="place-title-error place-slug place-slug-help"
        />
        <span v-if="errors.title" id="place-title-error" class="text-xs font-semibold text-destructive">⚠ {{ errors.title }}</span>
        <!-- The slug is made from the title and cannot be edited (DECISIONS.md D-075). -->
        <p id="place-slug" class="flex flex-wrap items-baseline gap-x-2 text-xs">
          <span class="font-semibold text-gray-700">Slug</span>
          <span class="break-all font-mono lowercase" :class="slug ? 'text-foreground' : 'text-muted-foreground'">{{ slug || "made from the title" }}</span>
        </p>
        <span v-if="errors.slug" id="place-slug-help" class="text-xs font-semibold text-destructive">⚠ {{ errors.slug }}</span>
        <span v-else id="place-slug-help" class="text-xs text-muted-foreground">
          Made from the title. Part of the place's address in the app and of its QR code.
        </span>
      </div>

      </template>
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
        form="create-place-form"
        class="rounded-full bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-60"
        :disabled="submitting"
      >
        {{ submitting ? "Creating…" : "Create place" }}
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
.border-destructive {
  border-color: #c0185e;
}
</style>
