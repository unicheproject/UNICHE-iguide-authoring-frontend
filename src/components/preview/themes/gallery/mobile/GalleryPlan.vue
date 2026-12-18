<script setup lang="ts">
/*
 * The museum's floor plan on a phone with the Gallery House theme (owner design "Gallery House — κάτοψη κινητού",
 * D-150): back, "Floor plan" and the language; a button per floor with its rooms; chips for what the plan shows; the
 * floor's plan with the exhibits (purple dots), routes (orange dashes) and events (green diamonds) on it, what the
 * chips or the chosen room leave out faint; a chosen exhibit's card over the plan's foot; under it the floor's rooms,
 * routes and events, or a chosen room's exhibits. Only the list scrolls.
 */
import { toRef } from "vue";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Headphones } from "lucide-vue-next";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import PlanImage from "../PlanImage.vue";
import { usePlanState } from "../usePlanState";

const props = defineProps<{ ctx: PreviewContext; museumId: string; floorId: string | null; language: string | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; back: [] }>();

const { t, floors, floorIndex, floor, f, kind, roomId, chosen, chips, room, selected, show, exhibitOn, pickFloor, pickKind, pickRoom, pick } = usePlanState(
  toRef(props, "ctx"),
  toRef(props, "museumId"),
  toRef(props, "floorId"),
);
</script>

<template>
  <div class="gp flex h-full flex-col">
    <!-- Header -->
    <div class="flex flex-none items-center gap-[0.6em] px-[1em] pt-[0.9em]">
      <button type="button" class="gp-round h-[2.75em] w-[2.75em]" :aria-label="t.back" @click="emit('back')"><ArrowLeft class="h-[1.15em] w-[1.15em] rtl:-scale-x-100" aria-hidden="true" /></button>
      <h1 class="min-w-0 flex-1 truncate text-[1.5em] font-semibold [font-family:var(--t-heading)]">{{ t.floorPlan }}</h1>
      <span class="flex h-[2.75em] min-w-[2.75em] flex-none items-center justify-center rounded-full bg-[#030712] px-[0.85em] text-[0.82em] font-bold uppercase text-white">{{ language ?? "—" }}</span>
    </div>

    <!-- Floors and what the plan shows -->
    <div class="flex flex-none flex-col gap-[0.6em] px-[1em] pt-[0.75em]">
      <div v-if="floors.length > 1" class="grid grid-cols-2 gap-[0.5em]" role="group" :aria-label="t.floorPlan">
        <button
          v-for="(x, i) in floors"
          :key="x.id"
          type="button"
          class="flex h-[3.25em] flex-col items-center justify-center gap-[0.1em] rounded-[0.9em] border-[1.5px]"
          :class="i === floorIndex ? 'border-[#030712] bg-[#030712] text-white' : 'border-[#D8D0E6] bg-white text-[#030712]'"
          :aria-pressed="i === floorIndex"
          @click="pickFloor(i)"
        >
          <strong class="text-[0.94em]">{{ x.label }}</strong>
          <span v-if="x.data.roomsLabel" class="text-[0.7em] opacity-75">{{ x.data.roomsLabel }}</span>
        </button>
      </div>
      <div class="-mx-[1em] flex gap-[0.5em] overflow-x-auto px-[1em] [scrollbar-width:none]" role="group" :aria-label="t.typeLabel">
        <button
          v-for="c in chips"
          :key="c.key"
          type="button"
          class="flex h-[2.25em] flex-none items-center gap-[0.4em] whitespace-nowrap rounded-full border-[1.5px] px-[0.75em] text-[0.82em] font-semibold"
          :class="kind === c.key ? 'border-[#030712] bg-[#030712] text-white' : 'border-[#D8D0E6] bg-white text-[#030712]'"
          :aria-pressed="kind === c.key"
          @click="pickKind(c.key)"
        >
          <span class="h-[0.6em] w-[0.6em] rounded-full" :style="{ background: kind === c.key && c.key === 'all' ? '#fff' : c.dot }" aria-hidden="true"></span>{{ c.label }}
        </button>
      </div>
    </div>

    <!-- The plan -->
    <div class="relative mx-[1em] mt-[0.75em] flex-none rounded-[1em] border border-[#E7E2EF] bg-white p-[0.5em]">
      <PlanImage
        v-if="f.plan"
        :floor="f"
        :alt="`${t.floorPlan}: ${floor.label}`"
        :routes-on="show('routes') && !room"
        :events-on="show('events') && !room"
        :exhibit-on="exhibitOn"
        :chosen="chosen"
        :room-id="roomId"
        interactive
        @pick="pick"
        @room="pickRoom"
      />
      <p v-else class="px-[0.5em] py-[2em] text-center text-[0.82em] text-[#5B5470]">{{ t.nothingHere }}</p>

      <!-- The chosen exhibit, over the plan's foot -->
      <div v-if="selected" class="absolute inset-x-[0.75em] bottom-[-0.5em] z-[2] flex translate-y-full items-center gap-[0.9em] rounded-[1.1em] bg-white p-[0.75em] shadow-[0_10px_30px_rgba(3,7,18,0.22)]">
        <span class="flex h-[4em] w-[4em] flex-none items-center justify-center overflow-hidden rounded-[0.75em] bg-[#E9E4DA]">
          <img v-if="selected.image" :src="selected.image" alt="" class="h-full w-full object-cover" />
          <BookOpen v-else class="h-[1.5em] w-[1.5em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.25em]">
          <strong class="text-[1.06em] font-semibold leading-tight [font-family:var(--t-heading)]">{{ selected.title }}</strong>
          <span v-if="selected.line" class="text-[0.7em] text-[#5B5470]">{{ selected.line }}</span>
          <span class="mt-[0.35em] flex gap-[0.5em]">
            <button type="button" class="flex h-[2.45em] items-center gap-[0.35em] rounded-[0.6em] bg-[#4C1D8B] px-[0.9em] text-[0.75em] font-bold text-white" @click="emit('open', selected.target)">
              <Headphones v-if="selected.audio" class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ selected.audio ? t.listen : t.viewDetails }}
            </button>
            <button type="button" class="h-[2.45em] rounded-[0.6em] border border-[#D8D0E6] bg-white px-[0.9em] text-[0.75em] font-semibold" @click="chosen = null">{{ t.close }}</button>
          </span>
        </span>
      </div>
    </div>

    <!-- The list -->
    <div class="mt-[0.9em] flex min-h-0 flex-1 flex-col gap-[0.5em] overflow-y-auto px-[1em] pb-[1em] pt-[0.25em] [scrollbar-width:none]" :class="{ 'pt-[7.5em]': selected }">
      <div v-if="room" class="flex items-center gap-[0.6em]">
        <button type="button" class="gp-round h-[2.25em] w-[2.25em]" :aria-label="t.allRooms" @click="pickRoom(null)"><ChevronLeft class="h-[1.05em] w-[1.05em] rtl:-scale-x-100" aria-hidden="true" /></button>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
          <strong class="text-[1.12em] font-semibold [font-family:var(--t-heading)]">{{ room.label }}</strong>
          <span class="text-[0.7em] text-[#5B5470]">{{ t.exhibitsN(room.count) }} · {{ floor.label }}</span>
        </span>
      </div>
      <div v-else class="flex items-baseline justify-between gap-[0.75em]">
        <strong class="text-[1.12em] font-semibold [font-family:var(--t-heading)]">{{ floor.label }}</strong>
        <span v-if="f.rooms.length" class="text-[0.75em] text-[#5B5470]">{{ t.tapRoom }}</span>
      </div>

      <!-- A room's exhibits -->
      <template v-if="room">
        <button
          v-for="e in f.exhibits.filter((x) => x.roomId === room!.id)"
          :key="e.target.id"
          type="button"
          class="gp-row"
          :class="chosen === e.target.id ? '!border-[#4C1D8B] !bg-[#F7F4FD]' : ''"
          :aria-pressed="chosen === e.target.id"
          @click="pick(e.target.id)"
        >
          <span class="flex h-[3.25em] w-[3.25em] flex-none items-center justify-center overflow-hidden rounded-[0.6em] bg-[#E9E4DA]">
            <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
            <BookOpen v-else class="h-[1.3em] w-[1.3em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
            <span class="gp-kind">{{ t.exhibit }}</span>
            <strong class="text-[0.94em] leading-snug">{{ e.title }}</strong>
            <span v-if="e.line" class="truncate text-[0.75em] text-[#5B5470]">{{ e.line }}</span>
          </span>
          <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </template>

      <!-- The floor: its rooms, routes and events -->
      <template v-else>
        <template v-if="show('objects')">
          <button v-for="r in f.rooms" :key="r.id" type="button" class="gp-row" @click="pickRoom(r.id)">
            <span class="gp-tile bg-[#EDE7F7]"><span class="h-[1.2em] w-[1.2em] rounded-full bg-[#4C1D8B]"></span></span>
            <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
              <span class="gp-kind">{{ t.room }}</span>
              <strong class="text-[0.94em] leading-snug">{{ r.label }}</strong>
              <span class="text-[0.75em] text-[#5B5470]">{{ t.exhibitsN(r.count) }}</span>
            </span>
            <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </template>
        <template v-if="show('routes')">
          <button v-for="r in f.routes" :key="r.target.id" type="button" class="gp-row" @click="emit('open', r.target)">
            <span class="gp-tile bg-[#FBE9E3]"><span class="h-[1.1em] w-[1.1em] rounded-[2px] bg-[#B4471F]"></span></span>
            <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
              <span class="gp-kind">{{ t.route }}</span>
              <strong class="text-[0.94em] leading-snug">{{ r.title }}</strong>
              <span class="truncate text-[0.75em] text-[#5B5470]">{{ r.line }}</span>
            </span>
            <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </template>
        <template v-if="show('events')">
          <button v-for="e in f.events" :key="e.target.id" type="button" class="gp-row" @click="emit('open', e.target)">
            <span class="gp-tile bg-[#E5F4EC]"><span class="h-[0.95em] w-[0.95em] rotate-45 rounded-[2px] bg-[#1F8A55]"></span></span>
            <span class="flex min-w-0 flex-1 flex-col gap-[0.1em]">
              <span class="gp-kind">{{ t.event }}</span>
              <strong class="text-[0.94em] leading-snug">{{ e.title }}</strong>
              <span class="truncate text-[0.75em] text-[#5B5470]">{{ [`${e.day} ${e.month}`, e.line].filter(Boolean).join(" · ") }}</span>
            </span>
            <ChevronRight class="h-[1.1em] w-[1.1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.gp {
  background: #f7f4fb;
  color: #030712;
}
.gp-round {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid #e7e2ef;
  background: #fff;
}
.gp-row {
  display: flex;
  width: 100%;
  flex: none;
  align-items: center;
  gap: 0.75em;
  border-radius: 0.9em;
  border: 1.5px solid #e7e2ef;
  background: #fff;
  padding: 0.6em;
  text-align: start;
}
.gp-tile {
  display: flex;
  height: 3.25em;
  width: 3.25em;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 0.6em;
}
.gp-kind {
  font-size: 0.68em;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #5b5470;
}
</style>
