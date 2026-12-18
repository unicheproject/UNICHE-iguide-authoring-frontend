<script setup lang="ts">
/**
 * One Template in Create a Project step 2 (owner design 2026-12-18): how visitors explore the place, what sets it apart,
 * what every Template shares, and the Categories it starts with (from `GET /templates`, so it never promises a Category
 * the Template does not ship). The whole card is one radio; "See examples" sits above it and opens the examples.
 */
import { computed } from "vue";
import { Check, Info } from "lucide-vue-next";
import type { ApplicationTemplate } from "@/platform/templates";
import { templateGuide } from "./templateGuide";

const props = defineProps<{ template: ApplicationTemplate; selected: boolean }>();
defineEmits<{ choose: []; examples: [] }>();

const guide = computed(() => templateGuide(props.template));
const titleId = computed(() => `template-${props.template.id}-title`);
const descId = computed(() => `template-${props.template.id}-desc`);
</script>

<template>
  <div
    class="relative flex min-w-0 flex-col rounded-xl border-[1.5px] bg-card p-4 transition-[border-color,background-color] duration-150"
    :class="selected ? 'border-primary bg-[#faf8fd]' : 'border-[#e5e3ec] hover:border-primary/50'"
  >
    <!-- The radio covers the card, so a click anywhere chooses it; "See examples" sits above it. -->
    <button
      type="button"
      role="radio"
      :aria-checked="selected"
      :aria-labelledby="titleId"
      :aria-describedby="descId"
      class="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      @click="$emit('choose')"
    ></button>

    <!-- The icon on the left, the check opposite it on the right. -->
    <span class="pointer-events-none flex items-start justify-between" aria-hidden="true">
      <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary">
        <component :is="guide.icon" class="h-5 w-5" :stroke-width="1.75" />
      </span>
      <span
        class="flex h-5 w-5 items-center justify-center rounded-full border-[1.5px]"
        :class="selected ? 'border-primary bg-primary text-primary-foreground' : 'border-[#b9b6c4] bg-card'"
      >
        <Check v-if="selected" class="h-3 w-3" :stroke-width="3.5" />
      </span>
    </span>

    <span :id="titleId" class="pointer-events-none mt-3.5 block text-[0.9375rem] font-extrabold leading-tight text-foreground">{{ guide.name }}</span>
    <span :id="descId" class="pointer-events-none mt-1 block text-xs leading-snug text-muted-foreground">{{ guide.description }}</span>

    <ul v-if="guide.features.length" class="pointer-events-none mt-3.5 flex flex-col gap-2.5 border-t border-[#eceaf1] pt-3.5">
      <li v-for="f in guide.features" :key="f.name" class="flex items-start gap-2 text-xs leading-snug">
        <Check class="mt-px h-3.5 w-3.5 shrink-0 text-[#14795a]" :stroke-width="3" aria-hidden="true" />
        <span><span class="font-bold text-foreground">{{ f.name }}</span><span class="text-muted-foreground"> - {{ f.note }}</span></span>
      </li>
    </ul>

    <span class="pointer-events-none mt-auto block pt-5 text-2xs leading-snug text-muted-foreground">
      <span v-if="guide.also" class="block">Also: {{ guide.also }}.</span>
      <span v-if="template.initialCategories.length" class="mt-1 block">
        Starts with the Categories {{ template.initialCategories.map((c) => c.name).join(", ") }}.
      </span>
    </span>

    <button
      v-if="guide.examples.length"
      type="button"
      class="relative mt-3 inline-flex items-center gap-1.5 self-start rounded-lg border border-[#e5e3ec] bg-card px-2.5 py-1.5 text-2xs font-bold text-foreground hover:border-primary hover:text-primary"
      @click="$emit('examples')"
    >
      <Info class="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      See examples<span class="sr-only"> of {{ guide.name }}</span>
    </button>
  </div>
</template>
