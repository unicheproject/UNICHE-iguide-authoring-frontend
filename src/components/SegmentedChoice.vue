<script setup lang="ts" generic="T extends string">
/**
 * One choice among a few, as the prototype's App settings rows draw it: joined pill buttons, the chosen one filled
 * (mockup `segmented`). Each button says whether it is pressed, so the state never rests on colour alone (`14` §4).
 */
defineProps<{
  modelValue: T;
  options: { value: T; label: string }[];
  /** Names the group for screen readers, such as the row's title. */
  label: string;
  disabled?: boolean;
}>();
defineEmits<{ "update:modelValue": [value: T] }>();
</script>

<template>
  <div role="group" :aria-label="label" class="inline-flex flex-none overflow-hidden rounded-full border border-[#e5e7eb] bg-card" :class="{ 'opacity-60': disabled }">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      :aria-pressed="modelValue === o.value"
      :disabled="disabled"
      class="px-3.5 py-2 text-2xs font-bold uppercase tracking-[0.06em] transition-colors"
      :class="modelValue === o.value ? 'bg-primary text-primary-foreground' : 'text-gray-700 hover:text-primary'"
      @click="$emit('update:modelValue', o.value)"
    >
      {{ o.label }}
    </button>
  </div>
</template>
