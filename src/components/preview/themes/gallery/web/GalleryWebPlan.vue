<script setup lang="ts">
/*
 * The museum's floor plan on the web with the Gallery House theme (owner design "Gallery House — κάτοψη web",
 * D-155): a panel with the crumbs, "Floor plan", the floors, the kind chips and the list (the floor's rooms, routes
 * and events, or a chosen room's exhibits); the plan beside it, zoomable, with its legend and a chosen exhibit's
 * card. The rules are the phone's (`usePlanState`).
 */
import { computed, ref, toRef, watch } from "vue";
import { BookOpen, ChevronLeft, ChevronRight, Headphones, Minus, Plus } from "lucide-vue-next";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import PlanImage from "../PlanImage.vue";
import { usePlanState } from "../usePlanState";
import "./web.css";

const props = defineProps<{ ctx: PreviewContext; museumId: string; floorId: string | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: [] }>();

const { t, floors, floorIndex, floor, f, kind, roomId, chosen, chips, room, selected, show, exhibitOn, pickFloor, pickKind, pickRoom, pick } = usePlanState(
  toRef(props, "ctx"),
  toRef(props, "museumId"),
  toRef(props, "floorId"),
);
const zoom = ref(1);
watch(floorIndex, () => (zoom.value = 1));
const legend = computed(() =>
  [
    { key: "objects", label: t.value.exhibits, on: f.value.exhibits.length > 0 },
    { key: "routes", label: t.value.route, on: f.value.routes.length > 0 },
    { key: "events", label: t.value.events, on: f.value.events.length > 0 },
  ].filter((x) => x.on),
);
</script>

<template>
  <div class="gw grid h-full min-h-0 grid-cols-[22em_1fr]">
    <!-- The panel -->
    <aside class="flex min-h-0 flex-col border-e border-[#E7E2EF] bg-white">
      <div class="flex flex-none flex-col gap-[0.8em] px-[1.3em] pb-[1em] pt-[1.3em]">
        <nav class="gw-crumbs" :aria-label="t.home">
          <button type="button" @click="emit('home')">{{ t.home }}</button><span aria-hidden="true">›</span><span>{{ t.floorPlan }}</span>
        </nav>
        <h1 class="text-[2.2em] font-semibold leading-tight [font-family:var(--t-heading)]">{{ t.floorPlan }}</h1>
        <div v-if="floors.length > 1" class="grid grid-cols-2 gap-[0.5em]" role="group" :aria-label="t.floorPlan">
          <button
            v-for="(x, i) in floors"
            :key="x.id"
            type="button"
            class="flex h-[3.6em] flex-col items-center justify-center gap-[0.1em] rounded-[0.9em] border-[1.5px]"
            :class="i === floorIndex ? 'border-[#030712] bg-[#030712] text-white' : 'border-[#D8D0E6] bg-white'"
            :aria-pressed="i === floorIndex"
            @click="pickFloor(i)"
          >
            <strong class="text-[0.95em]">{{ x.label }}</strong>
            <span v-if="x.data.roomsLabel" class="text-[0.7em] opacity-75">{{ x.data.roomsLabel }}</span>
          </button>
        </div>
        <div class="flex flex-wrap gap-[0.45em]" role="group" :aria-label="t.typeLabel">
          <button
            v-for="c in chips"
            :key="c.key"
            type="button"
            class="gw-pill flex h-[2.4em] items-center gap-[0.4em] px-[0.85em] text-[0.8em]"
            :class="{ 'is-on': kind === c.key }"
            :aria-pressed="kind === c.key"
            @click="pickKind(c.key)"
          >
            <span class="h-[0.6em] w-[0.6em] rounded-full" :style="{ background: kind === c.key && c.key === 'all' ? '#fff' : c.dot }" aria-hidden="true"></span>{{ c.label }}
          </button>
        </div>
      </div>

      <div class="flex min-h-0 flex-1 flex-col gap-[0.5em] overflow-y-auto border-t border-[#E7E2EF] px-[1.1em] pb-[1.2em] pt-[1em] [scrollbar-width:thin]">
        <div v-if="room" class="flex items-center gap-[0.6em]">
          <button type="button" class="flex h-[2.2em] w-[2.2em] flex-none items-center justify-center rounded-full border border-[#E7E2EF]" :aria-label="t.allRooms" @click="pickRoom(null)">
            <ChevronLeft class="h-[1em] w-[1em] rtl:-scale-x-100" aria-hidden="true" />
          </button>
          <span class="flex min-w-0 flex-col">
            <strong class="text-[1.1em] font-semibold [font-family:var(--t-heading)]">{{ room.label }}</strong>
            <span class="gw-muted text-[0.72em]">{{ t.exhibitsN(room.count) }} · {{ floor.label }}</span>
          </span>
        </div>
        <div v-else class="flex items-baseline justify-between gap-[0.6em]">
          <strong class="text-[1.15em] font-semibold [font-family:var(--t-heading)]">{{ floor.label }}</strong>
          <span v-if="f.rooms.length" class="gw-muted text-[0.75em]">{{ t.tapRoom }}</span>
        </div>

        <template v-if="room">
          <button
            v-for="e in f.exhibits.filter((x) => x.roomId === room!.id)"
            :key="e.target.id"
            type="button"
            class="gw-row"
            :class="chosen === e.target.id ? '!border-[#4C1D8B] !bg-[#F7F4FD]' : ''"
            :aria-pressed="chosen === e.target.id"
            @click="pick(e.target.id)"
          >
            <span class="gw-rtile bg-[#E9E4DA]">
              <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
              <BookOpen v-else class="h-[1.2em] w-[1.2em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
            </span>
            <span class="flex min-w-0 flex-1 flex-col"><span class="gw-kind">{{ t.exhibit }}</span><strong class="text-[0.9em] leading-snug">{{ e.title }}</strong></span>
            <ChevronRight class="h-[1em] w-[1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </template>
        <template v-else>
          <template v-if="show('objects')">
            <button v-for="r in f.rooms" :key="r.id" type="button" class="gw-row" @click="pickRoom(r.id)">
              <span class="gw-rtile bg-[#EDE7F7]"><span class="h-[1.1em] w-[1.1em] rounded-full bg-[#4C1D8B]"></span></span>
              <span class="flex min-w-0 flex-1 flex-col"><span class="gw-kind">{{ t.room }}</span><strong class="text-[0.9em] leading-snug">{{ r.label }}</strong><span class="gw-muted text-[0.72em]">{{ t.exhibitsN(r.count) }}</span></span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </template>
          <template v-if="show('routes')">
            <button v-for="r in f.routes" :key="r.target.id" type="button" class="gw-row" @click="emit('open', r.target)">
              <span class="gw-rtile bg-[#FBE9E3]"><span class="h-[1em] w-[1em] rounded-[2px] bg-[#B4471F]"></span></span>
              <span class="flex min-w-0 flex-1 flex-col"><span class="gw-kind">{{ t.route }}</span><strong class="text-[0.9em] leading-snug">{{ r.title }}</strong><span class="gw-muted truncate text-[0.72em]">{{ r.line }}</span></span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </template>
          <template v-if="show('events')">
            <button v-for="e in f.events" :key="e.target.id" type="button" class="gw-row" @click="emit('open', e.target)">
              <span class="gw-rtile bg-[#E5F4EC]"><span class="h-[0.85em] w-[0.85em] rotate-45 rounded-[2px] bg-[#1F8A55]"></span></span>
              <span class="flex min-w-0 flex-1 flex-col"><span class="gw-kind">{{ t.event }}</span><strong class="text-[0.9em] leading-snug">{{ e.title }}</strong><span class="gw-muted truncate text-[0.72em]">{{ [`${e.day} ${e.month}`, e.line].filter(Boolean).join(" · ") }}</span></span>
              <ChevronRight class="h-[1em] w-[1em] flex-none text-[#8A84A0] rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </template>
        </template>
      </div>
    </aside>

    <!-- The plan -->
    <section class="relative flex min-h-0 flex-col">
      <div class="absolute end-[1.2em] top-[1.2em] z-[3] flex flex-col gap-[0.5em]">
        <button type="button" class="gw-zoom" :aria-label="t.zoomIn" :disabled="zoom >= 2.5" @click="zoom = Math.min(2.5, zoom + 0.25)"><Plus class="h-[1.1em] w-[1.1em]" aria-hidden="true" /></button>
        <button type="button" class="gw-zoom" :aria-label="t.zoomOut" :disabled="zoom <= 1" @click="zoom = Math.max(1, zoom - 0.25)"><Minus class="h-[1.1em] w-[1.1em]" aria-hidden="true" /></button>
      </div>
      <div class="min-h-0 flex-1 overflow-auto p-[2.5em]">
        <div class="gw-card mx-auto p-[1.2em] shadow-[0_8px_30px_rgba(76,29,139,0.06)]" :style="{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? '56em' : 'none', fontSize: `${1.4 * zoom}em` }">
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
          <p v-else class="gw-muted py-[3em] text-center text-[0.6em]">{{ t.nothingHere }}</p>
        </div>
      </div>
      <!-- The chosen exhibit -->
      <div v-if="selected" class="absolute bottom-[4.5em] left-1/2 z-[3] flex w-[min(30em,calc(100%-4em))] -translate-x-1/2 items-center gap-[1em] rounded-[1.1em] bg-white p-[0.9em] shadow-[0_10px_30px_rgba(3,7,18,0.22)]">
        <span class="flex h-[4.4em] w-[4.4em] flex-none items-center justify-center overflow-hidden rounded-[0.75em] bg-[#E9E4DA]">
          <img v-if="selected.image" :src="selected.image" alt="" class="h-full w-full object-cover" />
          <BookOpen v-else class="h-[1.5em] w-[1.5em] text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-[0.25em]">
          <strong class="text-[1.15em] font-semibold leading-tight [font-family:var(--t-heading)]">{{ selected.title }}</strong>
          <span v-if="selected.line" class="gw-muted text-[0.75em]">{{ selected.line }}</span>
          <span class="mt-[0.3em] flex gap-[0.5em]">
            <button type="button" class="flex h-[2.4em] items-center gap-[0.35em] rounded-[0.6em] bg-[#4C1D8B] px-[0.9em] text-[0.78em] font-bold text-white" @click="emit('open', selected.target)">
              <Headphones v-if="selected.audio" class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ selected.audio ? t.listen : t.viewDetails }}
            </button>
            <button type="button" class="h-[2.4em] rounded-[0.6em] border border-[#D8D0E6] px-[0.9em] text-[0.78em] font-semibold" @click="pick(null)">{{ t.close }}</button>
          </span>
        </span>
      </div>
      <!-- Legend -->
      <div v-if="legend.length" class="pointer-events-none absolute bottom-[1.2em] start-[2.5em] flex gap-[1.1em] rounded-full border border-[#E7E2EF] bg-white px-[1.1em] py-[0.5em] text-[0.75em] font-semibold">
        <span v-for="l in legend" :key="l.key" class="flex items-center gap-[0.4em]">
          <span v-if="l.key === 'objects'" class="h-[0.65em] w-[0.65em] rounded-full bg-[#4C1D8B]"></span>
          <span v-else-if="l.key === 'routes'" class="w-[1.2em] border-t-2 border-dashed border-[#B4471F]"></span>
          <span v-else class="h-[0.6em] w-[0.6em] rotate-45 bg-[#1F8A55]"></span>{{ l.label }}
        </span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.gw-row {
  display: flex;
  width: 100%;
  flex: none;
  align-items: center;
  gap: 0.7em;
  border-radius: 0.9em;
  border: 1.5px solid #e7e2ef;
  background: #fff;
  padding: 0.55em;
  text-align: start;
}
.gw-rtile {
  display: flex;
  height: 3em;
  width: 3em;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 0.6em;
}
.gw-kind {
  font-size: 0.65em;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #5b5470;
}
.gw-zoom {
  display: flex;
  height: 2.8em;
  width: 2.8em;
  align-items: center;
  justify-content: center;
  border-radius: 0.8em;
  border: 1px solid #e7e2ef;
  background: #fff;
}
.gw-zoom:disabled {
  opacity: 0.4;
}
</style>
