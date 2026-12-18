<script setup lang="ts">
/*
 * The photos at the top of an Aegean web page (owner design "Κέρκυρα — web", D-148): a large one and the next beside
 * it with "All photos (n)"; each opens full screen.
 */
import { computed } from "vue";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewImage } from "@/workspace/preview";
import "./web.css";

const props = defineProps<{ photos: PreviewImage[]; language: string | null }>();
const emit = defineEmits<{ view: [index: number] }>();
const t = computed(() => previewStrings(props.language));
</script>

<template>
  <div v-if="photos.length" class="grid h-[24em] gap-[0.8em]" :class="photos.length > 1 ? 'grid-cols-[2fr_1fr]' : 'grid-cols-1'">
    <button type="button" class="overflow-hidden rounded-[1.1em]" :aria-label="t.photoOf(1, photos.length)" @click="emit('view', 0)">
      <img :src="photos[0].url" :alt="photos[0].alt" class="h-full w-full object-cover" />
    </button>
    <div v-if="photos.length > 1" class="relative overflow-hidden rounded-[1.1em]">
      <button type="button" class="h-full w-full" :aria-label="t.photoOf(2, photos.length)" @click="emit('view', 1)">
        <img :src="photos[1].url" :alt="photos[1].alt" class="h-full w-full object-cover" />
      </button>
      <button type="button" class="aw-pill absolute bottom-[1em] right-[1em]" @click="emit('view', 0)">{{ t.allPhotos }} ({{ photos.length }})</button>
    </div>
  </div>
</template>
