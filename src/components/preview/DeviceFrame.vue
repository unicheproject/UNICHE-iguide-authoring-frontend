<script setup lang="ts">
/**
 * A visitor screen drawn at its real size and scaled to the width it is given, or with `card` scaled to fit the
 * editors' "Preview in app" card, width and height (D-059, D-123). The default slot is the screen's content, laid out in `em` so it follows the
 * surface's base font size. Its background, text colour, and font come from the theme variables a parent sets
 * (`workspace/projectTheme.ts`), with the CMS default otherwise.
 */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { SURFACES, type Surface } from "./surfaces";

const props = defineProps<{
  surface: Surface;
  dir?: "ltr" | "rtl";
  lang?: string;
  browserChrome?: boolean;
  /**
   * As the prototype's "Preview in app" card (D-059, D-123): the whole screen of a device, laid out at a compact
   * screen size and scaled to fit the space its parent gives it, width and height.
   */
  card?: boolean;
}>();

const screen = computed(() => SURFACES[props.surface]);
const host = ref<HTMLElement | null>(null);
const hostWidth = ref(300);
const windowHeight = ref(typeof window === "undefined" ? 900 : window.innerHeight);
const onResize = () => (windowHeight.value = window.innerHeight);
let observer: ResizeObserver | null = null;
// The card's stage: the room the parent gives the screen.
const stage = ref<HTMLElement | null>(null);
const stageSize = ref({ width: 0, height: 0 });
let stageObserver: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => (hostWidth.value = entry.contentRect.width));
  if (host.value) observer.observe(host.value);
  stageObserver = new ResizeObserver(([entry]) => {
    stageSize.value = { width: entry.contentRect.width, height: entry.contentRect.height };
  });
  if (stage.value) stageObserver.observe(stage.value);
  window.addEventListener("resize", onResize);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  stageObserver?.disconnect();
  window.removeEventListener("resize", onResize);
});

/**
 * A card screen (D-123): laid out at a compact screen size of each surface (a phone, a laptop browser, a portrait
 * kiosk) and scaled down, never up, until the whole screen fits the stage. Where the stage is short, the screen may be
 * up to 15 % shorter than its proportions instead of smaller still: its header and bottom bar stay whole and only the
 * content under the first screen is left out, so it reads as a cropped screen rather than a cut-off one.
 */
const CARD_SCREEN: Record<Surface, { width: number; height: number; font: number }> = {
  MOBILE: { width: 360, height: 720, font: 13.5 },
  WEB: { width: 1024, height: 700, font: 15 },
  KIOSK: { width: 600, height: 1066, font: 17 },
};
const CROP = 0.85;
const card = computed(() => {
  const v = CARD_SCREEN[props.surface];
  // Less the frame's 1px border on each side.
  const width = stageSize.value.width - 2;
  const height = stageSize.value.height - 2;
  if (width <= 0 || height <= 0) return { ...v, scale: 0, visibleHeight: v.height };
  const scale = Math.min(1, width / v.width, height / (v.height * CROP));
  return { ...v, scale, visibleHeight: Math.min(v.height, height / scale) };
});
/**
 * Scaled to the width it is given, and never taller than the window less the CMS header and the page's own head
 * (about 10rem), so a whole phone or kiosk screen is in view on any laptop (D-121); narrower than its column then,
 * it is centred.
 */
const CHROME = 160;
const scale = computed(() =>
  Math.min(
    (hostWidth.value - (props.browserChrome ? 2 : 0)) / screen.value.width,
    Math.max(240, windowHeight.value - CHROME - (props.browserChrome ? 32 : 0)) / screen.value.height,
  ),
);
</script>

<template>
  <!-- D-123: the whole screen, scaled to the stage; the content under the first screen scrolls inside. -->
  <div v-if="card" ref="stage" data-preview-frame class="flex min-h-0 flex-1 items-center justify-center">
    <div
      class="relative flex-none overflow-hidden border border-[#d1d5db] shadow-[0_8px_24px_rgba(0,0,0,0.10)]"
      :class="surface === 'MOBILE' ? 'rounded-[16px]' : 'rounded-[8px]'"
      :style="{ width: `${card.width * card.scale + 2}px`, height: `${card.visibleHeight * card.scale + 2}px`, visibility: card.scale ? 'visible' : 'hidden' }"
    >
      <div
        class="absolute left-0 top-0 flex origin-top-left flex-col bg-[var(--t-bg,#fff)] text-[var(--t-text,#030712)] [font-family:var(--t-body,inherit)]"
        :style="{ width: `${card.width}px`, height: `${card.visibleHeight}px`, transform: `scale(${card.scale})`, fontSize: `${card.font}px` }"
        :dir="dir ?? 'ltr'"
        :lang="lang"
      >
        <slot />
      </div>
    </div>
  </div>
  <!-- `data-preview-frame`: the stand-in app inside has its own page outline, as the iframe of `12` §3 will. -->
  <!-- `host` measures the width on offer; the frame inside is as wide as the scaled screen, centred. -->
  <div v-else ref="host" data-preview-frame>
    <div
      class="mx-auto overflow-hidden"
      :class="browserChrome ? 'rounded-xl border bg-card shadow-sm' : ''"
      :style="{ width: `${screen.width * scale + (browserChrome ? 2 : 0)}px`, maxWidth: '100%' }"
    >
      <div v-if="browserChrome" class="flex gap-1.5 border-b bg-muted px-3.5 py-2.5" aria-hidden="true">
        <span v-for="n in 3" :key="n" class="h-2.5 w-2.5 rounded-full bg-[#d1d5db]"></span>
      </div>
      <div class="relative overflow-hidden" :style="{ height: `${screen.height * scale}px` }">
        <div
          class="absolute left-0 top-0 flex origin-top-left flex-col bg-[var(--t-bg,#fff)] text-[var(--t-text,#030712)] [font-family:var(--t-body,inherit)]"
          :style="{ width: `${screen.width}px`, height: `${screen.height}px`, transform: `scale(${scale})`, fontSize: `${screen.font}px` }"
          :dir="dir ?? 'ltr'"
          :lang="lang"
        >
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
