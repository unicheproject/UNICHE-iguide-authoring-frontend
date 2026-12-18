<script setup lang="ts">
/*
 * A floor's plan with what is placed on it (D-150, D-155): the plan image; routes as orange dashes through their
 * stops; rooms placed as points, as tap targets; events as green diamonds; exhibits as purple dots. What the caller
 * leaves out fades; a plan that only shows (not interactive) leaves events out unless asked. Sizes are in em, so the plan grows with its font size.
 */
import type { floorPlanOf } from "./content";

type Floor = ReturnType<typeof floorPlanOf>;
type Exhibit = Floor["exhibits"][number];

withDefaults(
  defineProps<{
    floor: Floor;
    alt: string;
    routesOn?: boolean;
    eventsOn?: boolean;
    exhibitOn?: (e: Exhibit) => boolean;
    chosen?: string | null;
    roomId?: string | null;
    /** Dots and rooms are buttons. */
    interactive?: boolean;
  }>(),
  { routesOn: false, eventsOn: false, exhibitOn: () => true, chosen: null, roomId: null, interactive: false },
);
const emit = defineEmits<{ pick: [id: string]; room: [id: string] }>();
const path = (points: { x: number; y: number }[]) => points.map((p) => `${p.x * 1000},${p.y * 1000}`).join(" ");
const at = (p: { x: number; y: number }) => ({ left: `${p.x * 100}%`, top: `${p.y * 100}%` });
</script>

<template>
  <div v-if="floor.plan" class="relative w-full" :style="{ aspectRatio: String(floor.plan.ratio) }">
    <img :src="floor.plan.url" :alt="alt" class="absolute inset-0 h-full w-full object-contain" />
    <svg class="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        v-for="r in floor.routes.filter((x) => x.points.length > 1)"
        :key="r.target.id"
        :points="path(r.points)"
        fill="none"
        stroke="#B4471F"
        stroke-width="2.5"
        stroke-dasharray="6 5"
        stroke-linecap="round"
        stroke-linejoin="round"
        vector-effect="non-scaling-stroke"
        :opacity="routesOn ? 1 : 0"
      />
    </svg>
    <template v-if="interactive">
      <button
        v-for="r in floor.rooms.filter((x) => x.at)"
        :key="r.id"
        type="button"
        class="absolute h-[2.6em] w-[2.6em] -translate-x-1/2 -translate-y-1/2 rounded-full"
        :class="roomId === r.id ? 'bg-[#4C1D8B]/15 ring-2 ring-[#4C1D8B]/40' : ''"
        :style="at(r.at!)"
        :aria-label="r.label"
        @click="emit('room', r.id)"
      ></button>
    </template>
    <span
      v-for="e in interactive || eventsOn ? floor.events.filter((x) => x.at) : []"
      :key="e.target.id"
      class="absolute h-[0.85em] w-[0.85em] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border-[1.5px] border-white bg-[#1F8A55] transition-opacity"
      :style="{ ...at(e.at!), opacity: eventsOn ? 1 : 0.12 }"
      :title="e.title"
    ></span>
    <component
      :is="interactive ? 'button' : 'span'"
      v-for="e in floor.exhibits.filter((x) => x.at)"
      :key="e.target.id"
      :type="interactive ? 'button' : undefined"
      class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#4C1D8B] shadow-[0_1px_3px_rgba(3,7,18,0.3)] transition-all"
      :class="chosen === e.target.id ? 'z-[1] h-[1.15em] w-[1.15em] ring-4 ring-[#4C1D8B]/25' : 'h-[0.8em] w-[0.8em]'"
      :style="{ ...at(e.at!), opacity: chosen === e.target.id || exhibitOn(e) ? 1 : 0.12 }"
      :aria-label="interactive ? e.title : undefined"
      :aria-pressed="interactive ? chosen === e.target.id : undefined"
      @click="interactive && emit('pick', e.target.id)"
    ></component>
  </div>
</template>
