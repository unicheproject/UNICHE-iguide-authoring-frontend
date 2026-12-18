<script setup lang="ts">
/**
 * The visitor Home Page before any content, in a style preset's fonts, colours, corners and spacing, on one surface:
 * a phone, a browser window or a kiosk screen (Create a Project step 3, owner design 2026-12-18). The header carries
 * the Project name, search when the Template has it, and the language button when the Project has more than one
 * language. Decorative: the caller names the style in words.
 */
import { computed } from "vue";
import { Compass, Home, Map, Route, Search } from "lucide-vue-next";
import { inkOn, type StylePreset } from "@/platform/templates";
import type { SurfaceName } from "@/platform/surfaces";
import { DENSITY, RADIUS } from "./styleScales";

const props = defineProps<{
  preset: StylePreset;
  surface: SurfaceName;
  headingFamily: string;
  bodyFamily: string;
  projectName: string;
  search: boolean;
  /** Shown as the language button; empty when the Project has one language. */
  languageCode?: string;
}>();

const heading = computed(() => `'${props.headingFamily}', serif`);
const body = computed(() => `'${props.bodyFamily}', sans-serif`);
const onPrimary = computed(() => inkOn(props.preset.primaryColor));
const radius = computed(() => RADIUS[props.preset.cornerRadius] ?? RADIUS.SOFT);
const density = computed(() => DENSITY[props.preset.density] ?? DENSITY.REGULAR);
const card = computed(() => ({
  borderRadius: radius.value.card,
  padding: density.value.pad,
  border: `1px solid color-mix(in srgb, ${props.preset.textColor} 14%, transparent)`,
  background: `color-mix(in srgb, ${props.preset.textColor} 4%, ${props.preset.backgroundColor})`,
  fontFamily: heading.value,
}));
const TABS = [
  { label: "Home", icon: Home },
  { label: "Explore", icon: Compass },
  { label: "Map", icon: Map },
  { label: "Routes", icon: Route },
];
</script>

<template>
  <div aria-hidden="true" class="flex h-full w-full items-center justify-center">
    <!-- Phone -->
    <div
      v-if="surface === 'MOBILE'"
      class="flex aspect-[9/18] h-full max-h-[22rem] flex-col overflow-hidden rounded-[22px] border-[5px] border-[#16131f] shadow-[0_10px_24px_-12px_rgba(20,10,40,0.45)]"
      :style="{ background: preset.backgroundColor, color: preset.textColor, fontFamily: body }"
    >
      <div class="flex items-center gap-1.5 px-2.5 py-2" :style="{ background: preset.primaryColor, color: onPrimary }">
        <span class="min-w-0 flex-1 truncate text-[11px] font-bold leading-none" :style="{ fontFamily: heading }">{{ projectName }}</span>
        <Search v-if="search" class="h-3 w-3 shrink-0" />
        <span v-if="languageCode" class="rounded-full border border-current px-1.5 text-[7px] font-bold uppercase leading-[12px]">{{ languageCode }}</span>
      </div>
      <div class="flex min-h-0 flex-1 flex-col px-2.5 pt-3" :style="{ gap: density.gap }">
        <span class="text-center text-[15px] font-bold leading-tight" :style="{ fontFamily: heading }">Welcome</span>
        <span class="text-center text-[7.5px] leading-snug opacity-75">Start with the highlights, or let a route guide you.</span>
        <span v-for="label in ['Highlights', 'Plan your visit']" :key="label" class="block text-center text-[8.5px] font-semibold" :style="card">{{ label }}</span>
        <span
          class="self-start px-2.5 py-[5px] text-[8px] font-bold"
          :style="{ background: preset.primaryColor, color: onPrimary, borderRadius: radius.button }"
        >Explore</span>
      </div>
      <div class="flex border-t px-1 pb-1.5 pt-1" :style="{ borderColor: `color-mix(in srgb, ${preset.textColor} 12%, transparent)` }">
        <span v-for="(t, i) in TABS" :key="t.label" class="flex flex-1 flex-col items-center gap-0.5 text-[6.5px]">
          <component
            :is="t.icon"
            class="h-3 w-3"
            :style="i === 0 ? { color: preset.primaryColor } : { opacity: 0.6 }"
            :stroke-width="i === 0 ? 2.5 : 2"
          />
          <span :style="i === 0 ? { color: preset.primaryColor, fontWeight: 700 } : { opacity: 0.7 }">{{ t.label }}</span>
        </span>
      </div>
    </div>

    <!-- Browser window -->
    <div
      v-else-if="surface === 'WEB'"
      class="flex aspect-[4/3] w-full flex-col overflow-hidden rounded-lg border border-[#d9d7e0] bg-white shadow-[0_10px_24px_-14px_rgba(20,10,40,0.4)]"
    >
      <div class="flex items-center gap-1 border-b border-[#e5e3ec] bg-[#f4f3f7] px-2 py-1">
        <span v-for="n in 3" :key="n" class="h-1.5 w-1.5 rounded-full bg-[#cfccd8]"></span>
        <span class="ml-1.5 h-2.5 flex-1 rounded-full bg-white"></span>
      </div>
      <div class="flex min-h-0 flex-1 flex-col" :style="{ background: preset.backgroundColor, color: preset.textColor, fontFamily: body }">
        <div class="flex items-center gap-2 px-3 py-1.5" :style="{ background: preset.primaryColor, color: onPrimary }">
          <span class="min-w-0 flex-1 truncate text-[9px] font-bold" :style="{ fontFamily: heading }">{{ projectName }}</span>
          <span v-for="t in TABS" :key="t.label" class="text-[6.5px] font-semibold opacity-90">{{ t.label }}</span>
          <Search v-if="search" class="h-2.5 w-2.5 shrink-0" />
          <span v-if="languageCode" class="rounded-full border border-current px-1 text-[6px] font-bold uppercase leading-[10px]">{{ languageCode }}</span>
        </div>
        <div class="flex flex-1 flex-col items-center justify-center px-4" :style="{ gap: density.gap }">
          <span class="text-[15px] font-bold leading-tight" :style="{ fontFamily: heading }">Welcome</span>
          <span class="text-[7px] opacity-75">Start with the highlights, or let a route guide you.</span>
          <span class="flex w-full gap-1.5">
            <span v-for="label in ['Highlights', 'Plan your visit']" :key="label" class="flex-1 text-center text-[8px] font-semibold" :style="card">{{ label }}</span>
          </span>
          <span class="px-2.5 py-1 text-[7.5px] font-bold" :style="{ background: preset.primaryColor, color: onPrimary, borderRadius: radius.button }">Explore</span>
        </div>
      </div>
    </div>

    <!-- Kiosk screen on its stand -->
    <div v-else class="flex w-full flex-col items-center">
      <div
        class="flex aspect-[16/10] w-full flex-col overflow-hidden rounded-md border-[5px] border-[#16131f]"
        :style="{ background: preset.backgroundColor, color: preset.textColor, fontFamily: body }"
      >
        <div class="flex items-center gap-2 px-3 py-1.5" :style="{ background: preset.primaryColor, color: onPrimary }">
          <span class="min-w-0 flex-1 truncate text-[9px] font-bold" :style="{ fontFamily: heading }">{{ projectName }}</span>
          <span v-if="languageCode" class="rounded-full border border-current px-1 text-[6px] font-bold uppercase leading-[10px]">{{ languageCode }}</span>
        </div>
        <div class="flex flex-1 flex-col justify-center px-3" :style="{ gap: density.gap }">
          <span class="text-[14px] font-bold leading-tight" :style="{ fontFamily: heading }">Welcome</span>
          <span class="grid grid-cols-3 gap-1.5">
            <span v-for="label in ['Highlights', 'Plan your visit', 'Map']" :key="label" class="py-2 text-center text-[8px] font-semibold" :style="card">{{ label }}</span>
          </span>
          <span class="self-start px-2.5 py-1 text-[7.5px] font-bold" :style="{ background: preset.primaryColor, color: onPrimary, borderRadius: radius.button }">Touch to start</span>
        </div>
      </div>
      <span class="h-5 w-3 bg-[#16131f]"></span>
      <span class="h-1.5 w-16 rounded-full bg-[#16131f]"></span>
    </div>
  </div>
</template>
