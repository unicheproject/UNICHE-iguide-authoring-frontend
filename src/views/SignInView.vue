<script setup lang="ts">
/**
 * Sign-in screen (D-118), after the owner's "Sign in · H, trail and statue" design: a headline and one button that
 * opens UNICHE sign-in, beside an animated phone that plays one loop of what iGuide publishes — an outdoor route
 * drawing its stops, a museum object being scanned, and a walk across a floor plan — under a floating pin.
 * In English only. The drawing is decorative (aria-hidden), scales to the window and
 * stands still for people who ask for reduced motion. On a phone the phone and pin come first and the button sits at
 * the bottom of the screen.
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
import { LogIn } from "lucide-vue-next";
import { login } from "@/platform/auth";
import logoUrl from "@/assets/sign-in/iguide-cms-logo.png";
import statueUrl from "@/assets/sign-in/statue.png";

// English only: the CMS has no other language yet (D-118).
const t = {
  title: "Sign in to iGuide",
  lead: "Places, routes and stories for museums, sites and trails, published to the web, a mobile app and the lobby kiosk.",
  cta: "Sign in",
  opening: "Opening UNICHE sign-in…",
  sub: "with your UNICHE account",
};

// The drawing is a fixed 600 × 600 stage, scaled down to the space its column has, so the whole page fits the window
// at any laptop height or zoom (D-118).
const STAGE = 600;
const art = ref<HTMLElement | null>(null);
const scale = ref(1);
let resize: ResizeObserver | null = null;
onMounted(() => {
  if (!art.value || typeof ResizeObserver === "undefined") return;
  resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    // On a phone only the phone and the pin show (about 300 × 560 of the stage), so they are drawn larger.
    const phone = window.matchMedia("(max-width: 767px)").matches;
    scale.value = phone
      ? Math.max(0.3, Math.min(1, width / 300, height / 560))
      : Math.max(0.3, Math.min(1, width / STAGE, height / STAGE));
  });
  resize.observe(art.value);
});
onBeforeUnmount(() => resize?.disconnect());

const redirecting = ref(false);
function signIn() {
  redirecting.value = true;
  void login();
}

/** Floor-plan rooms (x, y, w, h) and the order they light up as the visitor walks through them. */
const ROOMS = [
  { cls: "ig-r2", x: 0, y: 0, w: 96, h: 146 },
  { cls: "ig-r3", x: 102, y: 0, w: 96, h: 70 },
  { cls: "ig-r4", x: 102, y: 76, w: 96, h: 70 },
  { cls: "ig-r1", x: 0, y: 152, w: 198, h: 78 },
];
const DOORS = [
  { x: 38, y: 144, w: 20, h: 10 },
  { x: 94, y: 100, w: 10, h: 20 },
  { x: 140, y: 68, w: 20, h: 10 },
];
const EXHIBITS = [
  [23, 35],
  [61, 105],
  [171, 29],
  [121, 119],
  [155, 191],
];
</script>

<template>
  <main class="signin relative flex min-h-[30rem] flex-1 flex-col overflow-hidden">
    <!-- Background circuit lines -->
    <svg aria-hidden="true" viewBox="0 0 400 120" class="pointer-events-none absolute right-0 top-[9.375rem] h-[7.875rem] w-[26.25rem]">
      <path d="M10,52 L130,52 L170,12 L400,12" fill="none" stroke="#D7DADF" stroke-width="1.5" />
      <path d="M90,92 L400,92" fill="none" stroke="#D7DADF" stroke-width="1.5" />
      <circle cx="10" cy="52" r="3.5" fill="#D7DADF" />
      <circle cx="90" cy="92" r="3.5" fill="#D7DADF" />
    </svg>
    <svg aria-hidden="true" viewBox="0 0 300 60" class="pointer-events-none absolute bottom-[1.125rem] left-0 h-[3.75rem] w-[18.75rem] max-md:hidden">
      <path d="M0,10 L150,10 L190,50 L290,50" fill="none" stroke="#D7DADF" stroke-width="1.5" />
      <circle cx="290" cy="50" r="3.5" fill="#D7DADF" />
    </svg>

    <header class="relative mx-auto flex min-h-[5.125rem] w-full max-w-[80rem] flex-none items-center gap-4 px-6 py-5 md:px-16 [@media(min-height:700px)]:min-h-[6.125rem] [@media(min-height:700px)]:py-7">
      <img :src="logoUrl" alt="UNICHE iGuide CMS" class="block h-auto w-[min(15rem,55vw)] min-w-0 md:h-[1.875rem] md:w-auto" />
    </header>

    <!-- Capped at 80rem and centred, so the space between the button and the drawing stays the same on large screens. -->
    <div class="relative mx-auto flex min-h-0 w-full max-w-[80rem] flex-1 flex-col gap-5 px-6 pb-6 md:grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] md:items-center md:gap-6 md:px-16 md:pb-10 [@media(min-height:700px)]:md:pb-14">
      <section aria-labelledby="sign-in-title" class="flex max-w-[37.5rem] flex-col gap-[clamp(0.75rem,2.6vh,1.375rem)] max-md:flex-1">
        <h1 id="sign-in-title" class="m-0 text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.02em] text-[#121318] md:text-[clamp(1.875rem,min(6.2vh,4.2vw),3.125rem)]">
          {{ t.title }}
        </h1>
        <p class="m-0 max-w-[32.5rem] text-base leading-relaxed text-[#3E4149] md:text-[clamp(0.9375rem,min(2.4vh,1.5vw),1.1875rem)]">{{ t.lead }}</p>
        <!-- On a phone the button sits at the bottom of the screen, within thumb reach. -->
        <div class="mt-2.5 flex flex-col gap-3 max-md:mt-auto max-md:items-center max-md:pt-4">
          <button
            type="button"
            class="signin-cta flex h-[clamp(3.25rem,8vh,4rem)] w-full max-w-[27.5rem] items-center justify-center gap-3 rounded-full text-[1.0625rem] font-extrabold uppercase tracking-[0.06em] text-white transition-[filter,transform] hover:brightness-110 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#4B1E8C] active:translate-y-px disabled:cursor-wait disabled:opacity-80"
            :disabled="redirecting"
            @click="signIn"
          >
            <LogIn class="h-5 w-5" aria-hidden="true" />
            {{ redirecting ? t.opening : t.cta }}
          </button>
          <span class="text-[0.9375rem] text-[#5B5F68] max-md:text-sm">{{ t.sub }}</span>
        </div>
      </section>

      <!-- The animated illustration; decorative, scaled to its column, and left out on narrow screens. -->
      <div ref="art" aria-hidden="true" class="art relative order-first h-[clamp(12rem,38dvh,22rem)] min-h-0 min-w-0 flex-none md:order-none md:h-full">
      <div class="stage" :style="{ transform: `translate(-50%, -50%) scale(${scale})` }">
        <div class="art-floor" />

        <div class="phone">
          <div class="screen">
            <!-- Scene A: an outdoor route draws its stops -->
            <div class="ig-sA scene">
              <div class="absolute right-[-30px] top-0 h-full w-[120px] rounded-l-[45%] bg-[#CFE3EE]" />
              <svg viewBox="0 0 100 180" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
                <path d="M0,120 C30,110 50,130 70,118" fill="none" stroke="#FFFFFF" stroke-width="5" vector-effect="non-scaling-stroke" />
                <path
                  class="ig-route"
                  pathLength="1"
                  d="M18,150 L30,112 L52,98 L46,66 L66,40"
                  fill="none"
                  stroke="#6A3DD8"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <span class="ig-d1 dot left-[14%] top-[80%]" />
              <span class="ig-d2 dot left-[46%] top-[50%]" />
              <span class="ig-d3 dot left-[60%] top-[18%]" />
              <span class="stop-card">
                <span class="stop-kicker">NEXT STOP</span>
                <span class="stop-title">The Venetian fortress</span>
                <span class="stop-bar"><span class="stop-play">▶</span><span class="stop-track"><span class="ig-prog stop-fill" /></span></span>
              </span>
            </div>

            <!-- Scene B: a statue in a gallery is scanned and its hotspot appears -->
            <div class="ig-sB scene bg-[#F3F5F6]">
              <div class="absolute inset-x-0 bottom-0 top-[62%] bg-[#E6E8EC]" />
              <div class="ig-spot spot" />
              <span class="chip">GALLERY · ROOM 5</span>
              <div class="absolute left-[78px] top-[38px] h-[242px] w-[75px]">
                <img :src="statueUrl" alt="" class="absolute inset-0 block h-full w-full" />
                <span class="ig-scanup scan" />
                <span class="ig-hot hot left-[50px] top-[-4px]">5</span>
              </div>
              <span class="stop-card">
                <span class="stop-kicker">NEXT STOP</span>
                <span class="stop-title">Aphrodite of Milos</span>
                <span class="stop-bar"><span class="stop-play">▶</span><span class="stop-track"><span class="ig-mprog stop-fill" /></span></span>
              </span>
            </div>

            <!-- Scene C: a visitor walks across a floor plan to exhibit 3 -->
            <div class="ig-sC scene bg-[#F3F5F6]">
              <span class="chip">FLOOR 1 · GALLERIES</span>
              <div class="absolute left-4 top-[52px] h-[230px] w-[198px]">
                <div
                  v-for="r in ROOMS"
                  :key="r.cls"
                  :class="r.cls"
                  class="room"
                  :style="{ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }"
                />
                <div
                  v-for="(d, i) in DOORS"
                  :key="`d${i}`"
                  class="absolute bg-white"
                  :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${d.w}px`, height: `${d.h}px` }"
                />
                <span
                  v-for="([x, y], i) in EXHIBITS"
                  :key="`e${i}`"
                  class="absolute h-2.5 w-2.5 rounded-sm bg-[#E86AAE]"
                  :style="{ left: `${x}px`, top: `${y}px` }"
                />
                <svg viewBox="0 0 198 230" class="absolute left-0 top-0 h-[230px] w-[198px] overflow-visible">
                  <path
                    class="ig-trail"
                    pathLength="1"
                    d="M40,200 L48,148 L48,90 L99,110 L150,110 L150,73 L150,44"
                    fill="none"
                    stroke="#6A3DD8"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-opacity="0.45"
                  />
                </svg>
                <span class="ig-walk walker">
                  <span class="ig-pulse walker-dot" />
                  <span class="walker-dot walker-me" />
                </span>
                <span class="ig-hotc hot left-[178px] top-[6px]">3</span>
              </div>
              <span class="stop-card">
                <span class="stop-kicker">NEXT STOP</span>
                <span class="stop-title">Attic amphora</span>
                <span class="stop-bar"><span class="stop-play">▶</span><span class="stop-track"><span class="ig-pprog stop-fill" /></span></span>
              </span>
            </div>
          </div>
        </div>

        <!-- Floating pin -->
        <div class="ig-glow glow" />
        <div class="ig-pin-shadow pin-shadow" />
        <div class="ig-pin pin"><span class="pin-hole" /></div>

        <!-- Kiosk, right -->
        <div class="kiosk">
          <div class="kiosk-stand" />
          <div class="kiosk-head">
            <span class="kiosk-screen">
              <span class="bg-[#23A094]" /><span class="bg-[#8EDCD3]" /><span class="bg-[#8EDCD3]" />
              <span class="bg-[#8EDCD3]" /><span class="bg-[#23A094]" /><span class="bg-[#8EDCD3]" />
            </span>
          </div>
        </div>

        <!-- Signpost, left -->
        <div class="sign">
          <div class="sign-pole" />
          <div class="sign-right" />
          <div class="sign-left" />
          <div class="sign-shadow" />
        </div>
      </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.signin {
  color: #121318;
  background: linear-gradient(180deg, #f3f5f6 0%, #f7f7f8 100%);
}
.signin-cta {
  background: linear-gradient(90deg, #d12a8f 0%, #7a3fd8 55%, #1e9fc4 100%);
  box-shadow: 0 12px 28px rgba(122, 63, 216, 0.28);
}

/* ---- Illustration (a fixed-size drawing, so its geometry is in pixels) ---- */
.art {
  align-self: stretch;
}
/* On a phone only the phone and the floating pin are drawn (owner's mobile sketch, 2026-12-03). */
@media (max-width: 767px) {
  .art {
    align-self: auto;
  }
  .kiosk,
  .sign,
  .art-floor {
    display: none;
  }
}
.stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 600px;
  height: 600px;
  transform-origin: 50% 50%;
}
.art-floor {
  position: absolute;
  left: 50%;
  bottom: 40px;
  width: 520px;
  height: 90px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(18, 19, 24, 0.16), rgba(18, 19, 24, 0) 70%);
}
.phone {
  position: absolute;
  left: 50%;
  top: 150px;
  width: 250px;
  height: 420px;
  margin-left: -125px;
  padding: 10px;
  box-sizing: border-box;
  border-radius: 42px;
  background: linear-gradient(145deg, #ffffff, #d9dce1);
  box-shadow:
    20px 26px 50px rgba(18, 19, 24, 0.18),
    inset -6px -6px 14px rgba(18, 19, 24, 0.08),
    inset 4px 4px 10px rgba(255, 255, 255, 0.9);
  transform: rotate(-6deg);
}
.screen {
  position: relative;
  height: 100%;
  border-radius: 33px;
  overflow: hidden;
  background: #eef1ea;
}
.scene {
  position: absolute;
  inset: 0;
}
.dot {
  position: absolute;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #6a3dd8;
  border: 3px solid #ffffff;
}
.stop-card {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 6px 16px rgba(18, 19, 24, 0.12);
}
.stop-kicker {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: #6a3dd8;
}
.stop-title {
  font-size: 14px;
  font-weight: 800;
  color: #121318;
}
.stop-bar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.stop-play {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #6a3dd8;
  color: #ffffff;
  font-size: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stop-track {
  position: relative;
  flex: 1;
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
  background: #e5e7eb;
}
.stop-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 60%;
  border-radius: 2px;
  background: #6a3dd8;
}
.chip {
  position: absolute;
  left: 50%;
  top: 16px;
  transform: translateX(-50%);
  padding: 4px 10px;
  border-radius: 999px;
  background: #ffffff;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #6a3dd8;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(18, 19, 24, 0.08);
}
.spot {
  position: absolute;
  left: 50%;
  top: 34px;
  width: 180px;
  height: 250px;
  margin-left: -90px;
  background: radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0) 70%);
}
.scan {
  position: absolute;
  left: -6px;
  right: -6px;
  top: 100%;
  height: 3px;
  border-radius: 2px;
  background: #2cc3e0;
  box-shadow: 0 0 10px #2cc3e0;
}
.hot {
  position: absolute;
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border-radius: 50%;
  background: #6a3dd8;
  border: 3px solid #ffffff;
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.room {
  position: absolute;
  box-sizing: border-box;
  border: 2px solid #3e4149;
  background: #ffffff;
}
.walker {
  position: absolute;
  left: 40px;
  top: 200px;
  width: 0;
  height: 0;
}
.walker-dot {
  position: absolute;
  left: -8px;
  top: -8px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #6a3dd8;
}
.walker-me {
  box-sizing: border-box;
  border: 3px solid #ffffff;
  box-shadow: 0 2px 6px rgba(18, 19, 24, 0.25);
}
.glow {
  position: absolute;
  left: 50%;
  top: 96px;
  width: 150px;
  height: 60px;
  margin-left: -60px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(36, 184, 216, 0.45), rgba(36, 184, 216, 0) 70%);
}
.pin-shadow {
  position: absolute;
  left: calc(50% + 15px);
  top: 130px;
  width: 70px;
  height: 16px;
  border-radius: 50%;
  background: rgba(18, 19, 24, 0.4);
  filter: blur(4px);
  transform: translateX(-50%);
}
.pin {
  position: absolute;
  left: calc(50% + 15px);
  top: 20px;
  width: 84px;
  height: 84px;
  border-radius: 50% 50% 50% 0;
  background: linear-gradient(135deg, #f15bb5 0%, #7a3fd8 55%, #2cc3e0 100%);
  box-shadow:
    inset -8px -8px 18px rgba(18, 19, 24, 0.18),
    inset 8px 8px 16px rgba(255, 255, 255, 0.35),
    10px 14px 24px rgba(122, 63, 216, 0.3);
  transform: translate(-50%, 0) rotate(-45deg);
}
.pin-hole {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 30px;
  height: 30px;
  margin: -15px 0 0 -15px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: inset 2px 2px 6px rgba(18, 19, 24, 0.15);
}
.kiosk {
  position: absolute;
  right: 2%;
  bottom: 74px;
  width: 120px;
  height: 210px;
}
.kiosk-stand {
  position: absolute;
  left: 22px;
  bottom: 0;
  width: 76px;
  height: 150px;
  border-radius: 10px 10px 4px 4px;
  background: linear-gradient(145deg, #3fc2b5, #1e9488);
  box-shadow: inset -6px -6px 12px rgba(0, 0, 0, 0.12), 10px 14px 24px rgba(18, 19, 24, 0.14);
}
.kiosk-head {
  position: absolute;
  left: 0;
  bottom: 120px;
  width: 120px;
  height: 86px;
  border-radius: 12px;
  background: linear-gradient(145deg, #4cd0c2, #23a094);
  box-shadow: inset -6px -6px 12px rgba(0, 0, 0, 0.12), 8px 10px 20px rgba(18, 19, 24, 0.14);
}
.kiosk-screen {
  position: absolute;
  inset: 10px;
  border-radius: 6px;
  background: linear-gradient(160deg, #e9fbf8, #bdede7);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 6px;
  box-sizing: border-box;
}
.kiosk-screen > span {
  border-radius: 3px;
}
.sign {
  position: absolute;
  left: 0;
  bottom: 70px;
  width: 140px;
  height: 220px;
}
.sign-pole {
  position: absolute;
  left: 62px;
  bottom: 0;
  width: 16px;
  height: 210px;
  border-radius: 4px;
  background: linear-gradient(90deg, #e86aae, #c94190);
}
.sign-right {
  position: absolute;
  left: 30px;
  top: 18px;
  width: 108px;
  height: 38px;
  clip-path: polygon(0 0, 82% 0, 100% 50%, 82% 100%, 0 100%);
  background: linear-gradient(145deg, #f489c2, #d9529f);
  box-shadow: inset -4px -4px 8px rgba(0, 0, 0, 0.1);
}
.sign-left {
  position: absolute;
  left: 0;
  top: 66px;
  width: 100px;
  height: 36px;
  clip-path: polygon(18% 0, 100% 0, 100% 100%, 18% 100%, 0 50%);
  background: linear-gradient(145deg, #f489c2, #d9529f);
}
.sign-shadow {
  position: absolute;
  left: 36px;
  bottom: -6px;
  width: 70px;
  height: 14px;
  border-radius: 50%;
  background: rgba(18, 19, 24, 0.12);
}

/* ---- Animation: one 22.96 s loop, route → statue → floor plan, timings from the design ---- */
@keyframes igFloat {
  0%, 100% { transform: translate(-50%, 0) rotate(-45deg); }
  50% { transform: translate(-50%, -22px) rotate(-45deg); }
}
@keyframes igShadow {
  0%, 100% { transform: translateX(-50%) scale(1); opacity: 0.35; }
  50% { transform: translateX(-50%) scale(0.7); opacity: 0.18; }
}
@keyframes igGlow {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 0.95; }
}
@keyframes igDraw {
  0% { stroke-dashoffset: 1; }
  14.63%, 34.14% { stroke-dashoffset: 0; }
  35.36%, 100% { stroke-dashoffset: 1; }
}
@keyframes igPop1 {
  0% { transform: scale(0); }
  1.83% { transform: scale(1.2); }
  3.05%, 34.14% { transform: scale(1); }
  35.36%, 100% { transform: scale(0); }
}
@keyframes igPop2 {
  0%, 6.09% { transform: scale(0); }
  7.93% { transform: scale(1.2); }
  9.15%, 34.14% { transform: scale(1); }
  35.36%, 100% { transform: scale(0); }
}
@keyframes igPop3 {
  0%, 13.42% { transform: scale(0); }
  15.24% { transform: scale(1.2); }
  16.46%, 34.14% { transform: scale(1); }
  35.36%, 100% { transform: scale(0); }
}
@keyframes igSA {
  0%, 34.15% { opacity: 1; transform: scale(1); }
  34.41%, 89.72% { opacity: 0; transform: scale(1); }
  89.98%, 100% { opacity: 1; transform: scale(1); }
}
@keyframes igSB {
  0%, 24.39% { opacity: 0; transform: scale(1.03); }
  34.15%, 67.07% { opacity: 1; transform: scale(1); }
  67.33%, 100% { opacity: 0; transform: scale(1); }
}
@keyframes igSC {
  0%, 57.32% { opacity: 0; transform: scale(1.03); }
  67.07%, 90.24% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1); }
}
@keyframes igProg {
  0%, 15.85% { transform: scaleX(0); }
  23.18%, 34.14% { transform: scaleX(1); }
  34.75%, 100% { transform: scaleX(0); }
}
@keyframes igMProg {
  0%, 42.68% { transform: scaleX(0); }
  50%, 100% { transform: scaleX(1); }
}
@keyframes igPProg {
  0%, 76.81% { transform: scaleX(0); }
  83.57%, 100% { transform: scaleX(1); }
}
@keyframes igScanUp {
  0%, 34.14% { opacity: 0; top: 100%; }
  34.75% { opacity: 1; top: 100%; }
  41.47% { opacity: 1; top: 0%; }
  42.68%, 100% { opacity: 0; top: 0%; }
}
@keyframes igSpot {
  0%, 33.53% { opacity: 0; }
  36.58%, 100% { opacity: 1; }
}
@keyframes igHot {
  0%, 41.47% { transform: scale(0); }
  43.29% { transform: scale(1.2); }
  44.51%, 100% { transform: scale(1); }
}
@keyframes igWalk {
  0%, 67.07% { left: 40px; top: 200px; opacity: 0; }
  67.5% { left: 40px; top: 200px; opacity: 1; }
  68.84% { left: 48px; top: 148px; }
  70.85% { left: 48px; top: 90px; }
  72.75% { left: 99px; top: 110px; }
  74.46% { left: 150px; top: 110px; }
  75.73% { left: 150px; top: 73px; }
  76.83%, 100% { left: 150px; top: 44px; opacity: 1; }
}
@keyframes igTrail {
  0%, 67.5% { stroke-dashoffset: 1; }
  76.83%, 100% { stroke-dashoffset: 0; }
}
@keyframes igR1 {
  0%, 67.07% { background: #ffffff; }
  67.86%, 68.72% { background: #d6f2ee; }
  69.94%, 100% { background: #ffffff; }
}
@keyframes igR2 {
  0%, 68.47% { background: #ffffff; }
  69.33%, 71.95% { background: #d6f2ee; }
  73.17%, 100% { background: #ffffff; }
}
@keyframes igR3 {
  0%, 75.18% { background: #ffffff; }
  76.03%, 100% { background: #d6f2ee; }
}
@keyframes igR4 {
  0%, 72.38% { background: #ffffff; }
  73.17%, 74.82% { background: #d6f2ee; }
  76.03%, 100% { background: #ffffff; }
}
@keyframes igHotC {
  0%, 76.83% { transform: scale(0); }
  78.05% { transform: scale(1.2); }
  79.27%, 100% { transform: scale(1); }
}
@keyframes igPulse {
  0% { transform: scale(1); opacity: 0.5; }
  100% { transform: scale(2.6); opacity: 0; }
}

.ig-pin { animation: igFloat 3.2s ease-in-out infinite; }
.ig-pin-shadow { animation: igShadow 3.2s ease-in-out infinite; }
.ig-glow { animation: igGlow 3.2s ease-in-out infinite; }
.ig-route,
.ig-trail {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}
.ig-route { animation: igDraw 22.96s ease-in-out infinite; }
.ig-d1 { animation: igPop1 22.96s ease-out infinite; }
.ig-d2 { animation: igPop2 22.96s ease-out infinite; }
.ig-d3 { animation: igPop3 22.96s ease-out infinite; }
.ig-sA { transform-origin: 50% 50%; animation: igSA 22.96s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
.ig-sB { opacity: 0; transform-origin: 50% 50%; animation: igSB 22.96s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
.ig-sC { opacity: 0; transform-origin: 50% 50%; animation: igSC 22.96s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
.ig-prog,
.ig-mprog,
.ig-pprog { transform-origin: 0 50%; }
.ig-prog { animation: igProg 22.96s ease-in-out infinite; }
.ig-mprog { animation: igMProg 22.96s ease-in-out infinite; }
.ig-pprog { animation: igPProg 22.96s ease-in-out infinite; }
.ig-scanup { animation: igScanUp 22.96s cubic-bezier(0.45, 0, 0.25, 1) infinite; }
.ig-spot { animation: igSpot 22.96s ease infinite; }
.ig-hot { animation: igHot 22.96s ease-out infinite; }
.ig-walk { animation: igWalk 22.96s linear infinite; }
.ig-trail { animation: igTrail 22.96s linear infinite; }
.ig-r1 { animation: igR1 22.96s ease infinite; }
.ig-r2 { animation: igR2 22.96s ease infinite; }
.ig-r3 { animation: igR3 22.96s ease infinite; }
.ig-r4 { animation: igR4 22.96s ease infinite; }
.ig-pulse { animation: igPulse 1.6s ease-out infinite; }
.ig-hotc { animation: igHotC 22.96s ease-out infinite; }

/* Reduced motion: the outdoor route stands still, fully drawn. */
@media (prefers-reduced-motion: reduce) {
  .ig-pin,
  .ig-pin-shadow,
  .ig-glow,
  .ig-d1,
  .ig-d2,
  .ig-d3,
  .ig-sA,
  .ig-prog,
  .ig-spot,
  .ig-hot,
  .ig-mprog,
  .ig-pprog,
  .ig-walk,
  .ig-r1,
  .ig-r2,
  .ig-r3,
  .ig-r4,
  .ig-pulse,
  .ig-hotc {
    animation: none;
  }
  .ig-route,
  .ig-trail {
    animation: none;
    stroke-dashoffset: 0;
  }
  .ig-sB,
  .ig-sC,
  .ig-scanup {
    animation: none;
    opacity: 0;
  }
}
</style>
