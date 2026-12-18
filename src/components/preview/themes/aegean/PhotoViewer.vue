<script setup lang="ts">
/*
 * A photo full screen over the whole app (D-145, D-148): "Photo n of N", the previous and next (arrow keys too), its
 * caption, and Close (Esc too). The phone's point-of-interest page and the web pages share it.
 */
import { computed } from "vue";
import { ChevronLeft, ChevronRight, X } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewImage } from "@/workspace/preview";

const props = defineProps<{ photos: PreviewImage[]; index: number; language: string | null }>();
const emit = defineEmits<{ "update:index": [index: number | null] }>();

const t = computed(() => previewStrings(props.language));
const photo = computed(() => props.photos[props.index] ?? null);
const step = (by: number) => emit("update:index", (props.index + by + props.photos.length) % props.photos.length);
</script>

<template>
  <div
    v-if="photo"
    class="absolute inset-0 z-[1100] flex flex-col bg-black text-white"
    role="dialog"
    aria-modal="true"
    :aria-label="t.photoOf(index + 1, photos.length)"
    @keydown.esc="emit('update:index', null)"
    @keydown.left="step(-1)"
    @keydown.right="step(1)"
  >
    <div class="flex items-center justify-between px-[1em] py-[0.9em]">
      <span class="text-[0.78em] font-semibold tabular-nums">{{ t.photoOf(index + 1, photos.length) }}</span>
      <button type="button" class="flex h-[2.3em] w-[2.3em] items-center justify-center rounded-full bg-white/15" :aria-label="t.close" @click="emit('update:index', null)">
        <X class="h-[1.1em] w-[1.1em]" aria-hidden="true" />
      </button>
    </div>
    <div class="relative flex min-h-0 flex-1 items-center justify-center">
      <img :src="photo.url" :alt="photo.alt" class="max-h-full max-w-full object-contain" />
      <template v-if="photos.length > 1">
        <button type="button" class="viewer-step left-[0.6em]" :aria-label="t.previous" @click="step(-1)">
          <ChevronLeft class="h-[1.2em] w-[1.2em] rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <button type="button" class="viewer-step right-[0.6em]" :aria-label="t.next" @click="step(1)">
          <ChevronRight class="h-[1.2em] w-[1.2em] rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </template>
    </div>
    <p v-if="photo.caption" class="px-[1.2em] pb-[1.4em] pt-[0.8em] text-center text-[0.8em] leading-snug text-white/85">{{ photo.caption }}</p>
    <div v-else class="h-[1.4em]" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.viewer-step {
  position: absolute;
  top: 50%;
  display: flex;
  height: 2.4em;
  width: 2.4em;
  translate: 0 -50%;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: #1a1a1a;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}
</style>
