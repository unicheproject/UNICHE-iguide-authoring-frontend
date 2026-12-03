<script setup lang="ts">
/**
 * A Project's cover on the welcome page (D-110): the first image of its media library, since Projects have no cover
 * of their own yet. A Project in setup, or one without images, shows a soft purple box, darker than the grey page and the white card (D-119), with "Add a cover photo" so it is
 * clear what is missing. Covers are read once per Project per visit and only when the card comes into view.
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ImageIcon } from "lucide-vue-next";
import { apiRequest } from "@/platform/api";

const props = defineProps<{ projectId: string; enabled: boolean }>();

const cache = (globalThis as { __igCovers?: Map<string, Promise<string | null>> }).__igCovers ??= new Map();

function coverOf(projectId: string): Promise<string | null> {
  let hit = cache.get(projectId);
  if (!hit) {
    hit = apiRequest<{ content: { url: string; status: string }[] }>(
      `/projects/${encodeURIComponent(projectId)}/assets?type=IMAGE&size=10`,
    )
      .then((page) => page.content.find((a) => a.status !== "ARCHIVED")?.url ?? null)
      .catch(() => null);
    cache.set(projectId, hit);
  }
  return hit;
}

const url = ref<string | null>(null);
const failed = ref(false);
const root = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

onMounted(() => {
  if (!props.enabled || !root.value) return;
  const load = async () => (url.value = await coverOf(props.projectId));
  if (typeof IntersectionObserver === "undefined") return void load();
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      observer?.disconnect();
      void load();
    }
  }, { rootMargin: "200px" });
  observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <!-- Fills its frame absolutely, so a photo of any size is cropped to the frame and never resizes it. -->
  <div ref="root" class="absolute inset-0 overflow-hidden bg-muted">
    <img v-if="url && !failed" :src="url" alt="" class="absolute inset-0 h-full w-full object-cover" loading="lazy" @error="failed = true" />
    <div
      v-else
      class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[linear-gradient(160deg,#e2d9f3_0%,#cfc2ea_100%)] text-2xs font-semibold text-[#3f2470]"
    >
      <span class="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 shadow-[0_1px_3px_rgba(76,29,139,0.12)]" aria-hidden="true">
        <ImageIcon class="h-4 w-4 text-primary" />
      </span>
      <span>Add a cover photo</span>
    </div>
  </div>
</template>
