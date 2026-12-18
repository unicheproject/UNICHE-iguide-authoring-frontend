<script setup lang="ts">
/*
 * The top of an Aegean web page (D-148): the breadcrumb (the app, then the places it sits in), what it is, the title
 * in the heading face, and an action on the right.
 */
import type { PreviewTarget } from "@/workspace/preview";
import "./web.css";

defineProps<{
  crumbs: { label: string; target: PreviewTarget | "home" }[];
  title: string;
  missing?: boolean;
  /** "Place · Ionian Sea", "Point of interest · Nymfes". */
  eyebrow?: string | null;
}>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: [] }>();
</script>

<template>
  <header class="flex flex-col gap-[0.4em] pt-[1.4em]">
    <nav v-if="crumbs.length" class="aw-crumbs" aria-label="Breadcrumb">
      <template v-for="(c, i) in crumbs" :key="i">
        <button type="button" @click="c.target === 'home' ? emit('home') : emit('open', c.target)">{{ c.label }}</button>
        <span aria-hidden="true">›</span>
      </template>
      <span aria-current="page">{{ title }}</span>
    </nav>
    <div class="flex items-end justify-between gap-[1.5em]">
      <div class="min-w-0">
        <h1 class="text-[3.1em] font-bold leading-[1.02] [font-family:var(--t-heading)] [text-wrap:balance]" :class="{ 'aw-missing': missing }">{{ title }}</h1>
        <p v-if="eyebrow" class="mt-[0.3em] text-[0.9em] text-[var(--t-muted)]">{{ eyebrow }}</p>
        <slot name="below" />
      </div>
      <div class="flex-none pb-[0.3em]"><slot /></div>
    </div>
  </header>
</template>
