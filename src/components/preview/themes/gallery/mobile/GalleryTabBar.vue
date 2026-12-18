<script setup lang="ts">
/*
 * The Gallery House phone's tab bar (owner design "Gallery House — αρχική κινητού", D-149): Home, Collection, the
 * raised round Scan, Floor plan, Routes; the current tab in purple. The owner chose these fixed tabs over the
 * project's navigation.
 */
import { computed } from "vue";
import { House, LayoutGrid, Map as PlanIcon, QrCode, Route as RouteIcon } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";

export type GalleryTab = "home" | "collection" | "plan" | "routes";
const props = defineProps<{ current: GalleryTab | null; language: string | null }>();
const emit = defineEmits<{ go: [tab: GalleryTab]; scan: [] }>();
const t = computed(() => previewStrings(props.language));
const tabs = computed(() => [
  { key: "home" as const, label: t.value.home, icon: House },
  { key: "collection" as const, label: t.value.collection, icon: LayoutGrid },
  null,
  { key: "plan" as const, label: t.value.floorPlan, icon: PlanIcon },
  { key: "routes" as const, label: t.value.routes, icon: RouteIcon },
]);
</script>

<template>
  <nav class="relative z-[20] flex flex-none items-end border-t border-[#E7E2EF] bg-white px-[0.3em] pb-[0.7em] pt-[0.5em]" :aria-label="t.menu">
    <template v-for="(tab, i) in tabs" :key="i">
      <button
        v-if="tab"
        type="button"
        class="flex min-w-0 flex-1 flex-col items-center gap-[0.25em] text-[0.66em] font-semibold"
        :class="current === tab.key ? 'text-[#4C1D8B]' : 'text-[#5B5470]'"
        :aria-current="current === tab.key ? 'page' : undefined"
        @click="emit('go', tab.key)"
      >
        <component :is="tab.icon" class="h-[1.9em] w-[1.9em]" :stroke-width="1.8" aria-hidden="true" />
        <span class="truncate">{{ tab.label }}</span>
      </button>
      <button v-else type="button" class="flex min-w-0 flex-1 flex-col items-center gap-[0.25em] text-[0.66em] font-semibold text-[#4C1D8B]" @click="emit('scan')">
        <span class="-mt-[2.6em] flex h-[4.6em] w-[4.6em] items-center justify-center rounded-full border-[0.35em] border-white bg-[#4C1D8B] text-white shadow-[0_6px_18px_rgba(76,29,139,0.35)]">
          <QrCode class="h-[2em] w-[2em]" aria-hidden="true" />
        </span>
        <span>{{ t.scan }}</span>
      </button>
    </template>
  </nav>
</template>
