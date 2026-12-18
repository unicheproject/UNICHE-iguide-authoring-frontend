<script setup lang="ts">
/*
 * The Gallery House code sheet (D-149): what "Scan an exhibit" and "or type the exhibit's code" open. The preview has
 * no camera, so the sheet says where the app's camera would open; typing an exhibit's code (`03` §6 `code`) opens
 * it, an unknown code says so.
 */
import { computed, onMounted, ref } from "vue";
import { QrCode, X } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewData } from "@/workspace/previewData";

const props = defineProps<{ data: PreviewData; language: string | null; exhibitIds: string[] }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; close: [] }>();

const t = computed(() => previewStrings(props.language));
const code = ref("");
const notFound = ref<string | null>(null);
const input = ref<HTMLInputElement | null>(null);
onMounted(() => input.value?.focus());

function submit() {
  const typed = code.value.trim();
  if (!typed) return;
  const ids = new Set(props.exhibitIds);
  const poi = props.data.pois.find((p) => ids.has(p.id) && p.code?.trim().toLowerCase() === typed.toLowerCase());
  if (poi) emit("open", { type: "POI", id: poi.id });
  else notFound.value = typed;
}
</script>

<template>
  <div class="absolute inset-0 z-[1100] flex flex-col justify-end bg-[rgba(3,7,18,0.55)]" @click.self="emit('close')" @keydown.esc="emit('close')">
    <section class="gh-sheet" role="dialog" aria-modal="true" :aria-label="t.exhibitCode">
      <div class="flex items-center justify-between">
        <h2 class="text-[1.25em] font-semibold [font-family:var(--t-heading)]">{{ t.scanExhibit }}</h2>
        <button type="button" class="flex h-[2.4em] w-[2.4em] items-center justify-center rounded-full bg-[#F1EDF7]" :aria-label="t.close" @click="emit('close')">
          <X class="h-[1.1em] w-[1.1em]" aria-hidden="true" />
        </button>
      </div>
      <div class="flex items-center gap-[0.8em] rounded-[1em] bg-[#030712] p-[1em] text-white">
        <span class="flex h-[3em] w-[3em] flex-none items-center justify-center rounded-[0.8em] bg-white/15"><QrCode class="h-[1.5em] w-[1.5em]" aria-hidden="true" /></span>
        <p class="text-[0.82em] leading-snug text-[#D8D4E2]">{{ t.cameraNote }}</p>
      </div>
      <form class="flex flex-col gap-[0.5em]" @submit.prevent="submit">
        <label for="gh-code" class="text-[0.78em] font-semibold text-[#5B5470]">{{ t.exhibitCode }}</label>
        <div class="flex gap-[0.5em]">
          <input
            id="gh-code"
            ref="input"
            v-model="code"
            inputmode="numeric"
            autocomplete="off"
            :placeholder="t.codePlaceholder"
            class="h-[2.9em] min-w-0 flex-1 rounded-[0.8em] border border-[#DCD5E8] bg-white px-[0.9em] text-[1.05em] font-semibold tracking-[0.06em] outline-none focus:border-[#4C1D8B]"
            @input="notFound = null"
          />
          <button type="submit" class="h-[2.9em] rounded-[0.8em] bg-[#4C1D8B] px-[1.2em] text-[0.9em] font-bold text-white disabled:opacity-50" :disabled="!code.trim()">{{ t.open }}</button>
        </div>
        <p v-if="notFound" class="text-[0.8em] font-semibold text-[#B42318]" role="alert">{{ t.codeNotFound(notFound) }}</p>
      </form>
    </section>
  </div>
</template>

<style scoped>
.gh-sheet {
  display: flex;
  flex-direction: column;
  gap: 1em;
  border-radius: 1.4em 1.4em 0 0;
  background: #f7f4fb;
  padding: 1.2em 1.1em 1.6em;
  color: #030712;
}
</style>
