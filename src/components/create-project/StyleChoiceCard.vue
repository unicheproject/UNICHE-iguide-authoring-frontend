<script setup lang="ts">
/**
 * One style preset in Create a Project step 2: the visitor Home Page in that style above its name, what it is best
 * for, its four colours and its corners. A toggle button; the chosen one carries a ring and a check.
 */
import { useId } from "vue";
import { Check } from "lucide-vue-next";
import type { StylePreset } from "@/platform/templates";
import StyleHomePreview from "./StyleHomePreview.vue";
import { cornersLabel } from "./styleScales";

defineProps<{
  preset: StylePreset;
  selected: boolean;
  suggested: boolean;
  bestFor: string;
  /** Read after the card's visible text by screen readers: why it suits the place, its fonts, corners and spacing. */
  description: string;
  headingFamily: string;
  bodyFamily: string;
  projectName: string;
  languageCode?: string;
}>();
defineEmits<{ choose: [] }>();

const descriptionId = `style-description-${useId()}`;
</script>

<template>
  <button
    type="button"
    :aria-pressed="selected"
    :aria-describedby="descriptionId"
    class="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-left transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-[0_6px_18px_-8px_rgba(39,16,74,0.25)] focus-visible:outline-offset-2"
    :class="selected ? 'border-primary shadow-[0_0_0_2px_hsl(var(--primary))]' : 'border-[#e5e3ec]'"
    @click="$emit('choose')"
  >
    <span class="block h-[14.25rem] bg-[#edebe6] px-3 pt-3" aria-hidden="true">
      <span class="block h-full overflow-hidden rounded-t-[10px] shadow-[0_2px_10px_-2px_rgba(20,10,40,0.22)] ring-1 ring-black/[0.06]">
        <StyleHomePreview
          :preset="preset"
          :heading-family="headingFamily"
          :body-family="bodyFamily"
          :project-name="projectName"
          :language-code="languageCode"
        />
      </span>
    </span>
    <span
      v-if="selected"
      class="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md"
      aria-hidden="true"
    >
      <Check class="h-3.5 w-3.5" :stroke-width="3" />
    </span>
    <span class="flex flex-1 flex-col gap-1 border-t border-[#eceaf1] px-3 pb-3 pt-2.5">
      <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span class="min-w-0 text-[0.9375rem] font-bold leading-tight text-foreground" :style="{ fontFamily: `'${headingFamily}', serif` }">
          {{ preset.name }}
        </span>
        <span v-if="suggested" class="shrink-0 rounded-full bg-secondary px-1.5 py-px text-2xs font-bold text-primary">Suggested</span>
      </span>
      <span class="text-xs leading-snug text-muted-foreground">{{ bestFor }}</span>
      <span class="mt-auto flex items-center gap-1 pt-1.5">
        <span
          v-for="c in [preset.primaryColor, preset.secondaryColor, preset.backgroundColor, preset.textColor]"
          :key="c"
          class="h-3 w-3 rounded-full ring-1 ring-inset ring-black/15"
          :style="{ background: c }"
          aria-hidden="true"
        ></span>
        <span class="ml-1.5 text-2xs text-muted-foreground">{{ cornersLabel(preset) }}</span>
      </span>
    </span>
    <span :id="descriptionId" class="sr-only">{{ description }}</span>
  </button>
</template>
