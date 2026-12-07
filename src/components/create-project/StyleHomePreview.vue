<script setup lang="ts">
/**
 * The visitor Home Page before any content, drawn in a style preset's fonts, colours, corners and spacing: the
 * Project name in the header, a welcome, two cards and the main button (`12` §4 step 2). Decorative: the caller
 * names the style in words.
 */
import { inkOn, type StylePreset } from "@/platform/templates";
import { DENSITY, RADIUS } from "./styleScales";

const props = defineProps<{
  preset: StylePreset;
  headingFamily: string;
  bodyFamily: string;
  projectName: string;
  /** Shown as the language button when the Project has more than one language. */
  languageCode?: string;
}>();

const heading = () => `'${props.headingFamily}', serif`;
</script>

<template>
  <div
    aria-hidden="true"
    class="flex h-full flex-col overflow-hidden"
    :style="{ background: preset.backgroundColor, color: preset.textColor, fontFamily: `'${bodyFamily}', sans-serif` }"
  >
    <div class="flex items-center gap-1.5 px-2.5 py-[7px]" :style="{ background: preset.primaryColor, color: inkOn(preset.primaryColor) }">
      <span class="min-w-0 flex-1 truncate text-[10px] font-bold leading-none" :style="{ fontFamily: heading() }">{{ projectName }}</span>
      <span
        v-if="languageCode"
        class="border border-current px-1 text-[7px] font-bold uppercase leading-[11px]"
        :style="{ borderRadius: RADIUS[preset.cornerRadius]?.button }"
      >{{ languageCode }}</span>
    </div>
    <div class="flex flex-1 flex-col px-2.5 pt-2.5" :style="{ gap: DENSITY[preset.density]?.gap }">
      <span class="text-center text-[15px] font-bold leading-tight" :style="{ fontFamily: heading() }">Welcome</span>
      <span class="text-center text-[7.5px] leading-snug opacity-75">Start with the highlights, or let a route guide you.</span>
      <span
        v-for="label in ['Highlights', 'Plan your visit']"
        :key="label"
        class="block text-center text-[8.5px] font-semibold"
        :style="{
          borderRadius: RADIUS[preset.cornerRadius]?.card,
          padding: DENSITY[preset.density]?.pad,
          border: `1px solid color-mix(in srgb, ${preset.textColor} 14%, transparent)`,
          background: `color-mix(in srgb, ${preset.textColor} 4%, ${preset.backgroundColor})`,
          fontFamily: heading(),
        }"
      >
        {{ label }}
      </span>
      <span
        class="self-start px-2.5 py-[5px] text-[8px] font-bold"
        :style="{ background: preset.primaryColor, color: inkOn(preset.primaryColor), borderRadius: RADIUS[preset.cornerRadius]?.button }"
      >
        Explore
      </span>
    </div>
  </div>
</template>
