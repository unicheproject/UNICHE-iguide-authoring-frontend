<script setup lang="ts">
/*
 * An exhibit's narration as the Gallery House designs draw it (D-154, D-155): a black card with a round play and
 * pause button, "Audio description · language", the time, and a bar that seeks.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Pause, Play } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";

const props = defineProps<{ url: string; language: string | null; defaultLanguage: string | null }>();
const t = computed(() => previewStrings(props.language));
const audio = ref<HTMLAudioElement | null>(null);
const playing = ref(false);
const time = ref(0);
const duration = ref(0);
const languageName = computed(() => {
  const code = props.language ?? props.defaultLanguage;
  if (!code) return null;
  try {
    const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
    return name ? name.charAt(0).toLocaleUpperCase(code) + name.slice(1) : null;
  } catch {
    return null;
  }
});
const clock = (s: number) => (Number.isFinite(s) ? `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "--:--");
function toggle() {
  const a = audio.value;
  if (!a) return;
  if (a.paused) void a.play().catch(() => (playing.value = false));
  else a.pause();
}
function seek(e: MouseEvent) {
  const a = audio.value;
  const bar = e.currentTarget as HTMLElement;
  if (!a || !duration.value) return;
  const r = bar.getBoundingClientRect();
  const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  a.currentTime = f * duration.value;
}
watch(() => props.url, () => {
  playing.value = false;
  time.value = 0;
});
onBeforeUnmount(() => audio.value?.pause());
</script>

<template>
  <div class="flex items-center gap-[0.9em] rounded-[1em] bg-[#030712] px-[0.9em] py-[0.75em] text-white">
    <button type="button" class="flex h-[3.25em] w-[3.25em] flex-none items-center justify-center rounded-full bg-white text-[#030712]" :aria-label="playing ? t.pause : t.play" @click="toggle">
      <Pause v-if="playing" class="h-[1.3em] w-[1.3em]" fill="currentColor" aria-hidden="true" />
      <Play v-else class="ms-[0.15em] h-[1.3em] w-[1.3em]" fill="currentColor" aria-hidden="true" />
    </button>
    <span class="flex min-w-0 flex-1 flex-col gap-[0.5em]">
      <span class="flex justify-between gap-[0.5em] text-[0.75em] text-[#CFC8DD]">
        <span class="truncate">{{ [t.audioDescription, languageName].filter(Boolean).join(" · ") }}</span>
        <span class="flex-none tabular-nums">{{ clock(time) }} / {{ clock(duration) }}</span>
      </span>
      <span class="block h-[0.25em] cursor-pointer rounded-full bg-white/20" role="slider" :aria-label="t.audioDescription" aria-valuemin="0" :aria-valuemax="Math.round(duration)" :aria-valuenow="Math.round(time)" @click="seek">
        <span class="block h-full rounded-full bg-[#B79CFF]" :style="{ width: duration ? `${(time / duration) * 100}%` : '0%' }"></span>
      </span>
    </span>
    <audio
      ref="audio"
      :src="url"
      preload="metadata"
      class="hidden"
      @play="playing = true"
      @pause="playing = false"
      @ended="playing = false"
      @timeupdate="time = ($event.target as HTMLAudioElement).currentTime"
      @loadedmetadata="duration = ($event.target as HTMLAudioElement).duration"
    ></audio>
  </div>
</template>
