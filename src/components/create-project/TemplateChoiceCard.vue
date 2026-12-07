<script setup lang="ts">
/**
 * One Template in Create a Project step 2, with what it builds: where the app runs, the capabilities that set it apart
 * from the other Templates, those it leaves out, what every Template shares, and the Categories it starts with. All of
 * it comes from `GET /templates`, so it never promises more than the Template ships. A toggle button.
 */
import { Check, Minus } from "lucide-vue-next";
import type { ApplicationTemplate } from "@/platform/templates";

defineProps<{
  template: ApplicationTemplate;
  selected: boolean;
  surfaces: string[];
  /** Capabilities this Template has that not every Template has: name and one line on what it does. */
  has: { name: string; note: string }[];
  /** Capabilities other Templates have and this one does not. */
  lacks: string[];
  /** What every Template offers, in one line. */
  shared: string;
}>();
defineEmits<{ choose: [] }>();
</script>

<template>
  <button
    type="button"
    :aria-pressed="selected"
    class="relative flex min-w-0 flex-col gap-2.5 rounded-xl border bg-card px-3.5 pb-3.5 pt-3 text-left transition-[border-color,box-shadow] duration-150 hover:border-primary/50"
    :class="selected ? 'border-primary bg-[#faf8fd] shadow-[0_0_0_2px_hsl(var(--primary))]' : 'border-[#e5e3ec]'"
    @click="$emit('choose')"
  >
    <span
      v-if="selected"
      class="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
      aria-hidden="true"
    >
      <Check class="h-3.5 w-3.5" :stroke-width="3" />
    </span>
    <span class="block pr-8">
      <span class="block text-sm font-bold leading-tight text-foreground">{{ template.name }}</span>
      <span class="mt-1 block text-xs leading-snug text-muted-foreground">{{ template.description }}</span>
    </span>

    <span class="flex flex-wrap gap-1.5">
      <span class="sr-only">Runs as:</span>
      <span v-for="s in surfaces" :key="s" class="rounded-full bg-secondary px-2.5 py-0.5 text-2xs font-bold text-primary">{{ s }}</span>
    </span>

    <span v-if="has.length || lacks.length" class="flex flex-col gap-1.5 border-t border-[#eceaf1] pt-2.5">
      <span v-for="c in has" :key="c.name" class="flex items-start gap-2 text-xs leading-snug">
        <Check class="mt-px h-3.5 w-3.5 shrink-0 text-[#14795a]" :stroke-width="3" aria-hidden="true" />
        <span><span class="font-semibold text-foreground">{{ c.name }}</span><span class="text-muted-foreground"> · {{ c.note }}</span></span>
      </span>
      <span v-if="lacks.length" class="flex items-start gap-2 text-xs leading-snug text-muted-foreground">
        <Minus class="mt-px h-3.5 w-3.5 shrink-0" :stroke-width="3" aria-hidden="true" />
        <span>Not included: {{ lacks.join(", ") }}</span>
      </span>
    </span>

    <span class="mt-auto block text-2xs leading-snug text-muted-foreground">
      <span v-if="shared">Also: {{ shared }}.</span>
      <span v-if="template.initialCategories.length" class="mt-0.5 block">
        Starts with the Categories {{ template.initialCategories.map((c) => c.name).join(", ") }}.
      </span>
    </span>
  </button>
</template>
