<script setup lang="ts">
/**
 * One style preset in Create a Project step 3 (owner design 2026-12-18): a small swatch of the style (its header with
 * "Welcome" in the heading font, a field and the main button in its colours and corners) above its name and what it
 * is best for. A toggle button; the whole Home Page is in the preview beside the cards.
 */
import { useId } from "vue";
import { inkOn, type StylePreset } from "@/platform/templates";
import { RADIUS } from "./styleScales";

defineProps<{
  preset: StylePreset;
  selected: boolean;
  bestFor: string;
  /** Read after the card's visible text by screen readers: why it suits the place, its fonts, corners and spacing. */
  description: string;
  headingFamily: string;
}>();
defineEmits<{ choose: [] }>();

const descriptionId = `style-description-${useId()}`;
</script>

<template>
  <button
    type="button"
    :aria-pressed="selected"
    :aria-describedby="descriptionId"
    class="flex min-w-0 flex-col overflow-hidden rounded-lg border-[1.5px] bg-card text-left transition-[border-color,box-shadow] duration-150 hover:border-primary/50 focus-visible:outline-offset-2"
    :class="selected ? 'border-primary' : 'border-[#e5e3ec]'"
    @click="$emit('choose')"
  >
    <span class="flex flex-col gap-1.5 px-1.5 pb-2 pt-1.5" :style="{ background: preset.backgroundColor }" aria-hidden="true">
      <span
        class="block truncate px-1.5 py-[3px] text-[0.5625rem] font-bold leading-tight"
        :style="{
          background: preset.primaryColor,
          color: inkOn(preset.primaryColor),
          fontFamily: `'${headingFamily}', serif`,
          borderRadius: RADIUS[preset.cornerRadius]?.button === '999px' ? '4px' : RADIUS[preset.cornerRadius]?.button,
        }"
      >Welcome</span>
      <span class="flex items-center gap-1.5">
        <span
          class="h-2.5 flex-1 bg-white"
          :style="{
            borderRadius: RADIUS[preset.cornerRadius]?.button,
            border: `1px solid color-mix(in srgb, ${preset.textColor} 14%, transparent)`,
          }"
        ></span>
        <span class="h-2.5 w-6" :style="{ background: preset.primaryColor, borderRadius: RADIUS[preset.cornerRadius]?.button }"></span>
      </span>
    </span>
    <span class="flex flex-1 flex-col gap-0.5 px-2 pb-2 pt-1.5">
      <span class="truncate text-xs font-bold leading-tight text-foreground">{{ preset.name }}</span>
      <span class="text-2xs leading-snug text-muted-foreground">{{ bestFor }}</span>
    </span>
    <span :id="descriptionId" class="sr-only">{{ description }}</span>
  </button>
</template>
