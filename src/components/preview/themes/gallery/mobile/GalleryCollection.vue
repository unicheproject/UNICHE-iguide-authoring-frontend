<script setup lang="ts">
/*
 * The museum's collection on a phone with the Gallery House theme (owner design "Gallery House — συλλογή (κινητό)",
 * D-153): back and the language; the museum and how many exhibits, "Collection"; search by name or code with the QR
 * button; chips for the rooms and for the Categories; how many show; a two-column grid of exhibits with their codes,
 * twelve at a time. The design's material and period have no fields (G-047): the second row filters by Category.
 */
import { computed, toRef } from "vue";
import { ArrowLeft, LayoutGrid, QrCode, Search } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { useCollection } from "../useCollection";

const props = defineProps<{ ctx: PreviewContext; museumId: string; brand: string; language: string | null }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; back: []; scan: [] }>();

const t = computed(() => previewStrings(props.ctx.language));
const { c, rooms, categories, q, room, category, PAGE, limit, inRoom, matching, shown, reset } = useCollection(toRef(props, "ctx"), toRef(props, "museumId"));
</script>

<template>
  <div class="gc min-h-full pb-[2em]">
    <div class="flex items-center gap-[0.6em] px-[1em] pt-[0.9em]">
      <button type="button" class="flex h-[2.75em] w-[2.75em] flex-none items-center justify-center rounded-full border border-[#E7E2EF] bg-white" :aria-label="t.back" @click="emit('back')">
        <ArrowLeft class="h-[1.15em] w-[1.15em] rtl:-scale-x-100" aria-hidden="true" />
      </button>
      <span class="flex-1"></span>
      <span class="flex h-[2.75em] min-w-[2.75em] flex-none items-center justify-center rounded-full bg-[#030712] px-[0.85em] text-[0.82em] font-bold uppercase text-white">{{ language ?? "—" }}</span>
    </div>

    <div class="flex flex-col gap-[0.4em] px-[1.25em] pt-[1.1em]">
      <span class="text-[0.75em] font-bold uppercase tracking-[0.1em] text-[#5B5470]">{{ brand }} · {{ t.exhibitsN(c.exhibits.length) }}</span>
      <h1 class="text-[2.25em] font-semibold leading-tight [font-family:var(--t-heading)]">{{ t.collection }}</h1>
    </div>

    <div class="flex flex-col gap-[0.6em] px-[1em] pt-[1em]">
      <div class="flex gap-[0.5em]">
        <label class="flex h-[3em] min-w-0 flex-1 items-center gap-[0.6em] rounded-[0.9em] border border-[#D8D0E6] bg-white px-[0.9em]">
          <Search class="h-[1.05em] w-[1.05em] flex-none text-[#5B5470]" aria-hidden="true" />
          <input v-model="q" type="search" :placeholder="t.searchNameOrCode" :aria-label="t.searchNameOrCode" class="w-full min-w-0 bg-transparent text-[0.88em] outline-none placeholder:text-[#8A84A0]" />
        </label>
        <button type="button" class="flex h-[3em] w-[3em] flex-none items-center justify-center rounded-[0.9em] bg-[#4C1D8B] text-white" :aria-label="t.scanExhibit" @click="emit('scan')">
          <QrCode class="h-[1.35em] w-[1.35em]" aria-hidden="true" />
        </button>
      </div>
      <div v-if="rooms.length > 1" class="gc-row" role="group" :aria-label="t.roomsLabel">
        <button type="button" class="gc-chip h-[2.4em] text-[0.82em]" :class="room === null ? 'gc-on' : ''" :aria-pressed="room === null" @click="room = null">{{ t.allRooms }}</button>
        <button v-for="r in rooms" :key="r.id" type="button" class="gc-chip h-[2.4em] text-[0.82em]" :class="room === r.id ? 'gc-on' : ''" :aria-pressed="room === r.id" @click="room = r.id">{{ r.label }}</button>
      </div>
      <div v-if="categories.length > 1" class="gc-row" role="group" :aria-label="t.allCategories">
        <button type="button" class="gc-chip gc-sub h-[2.15em] text-[0.75em]" :class="category === null ? 'gc-sub-on' : ''" :aria-pressed="category === null" @click="category = null">{{ t.allCategories }}</button>
        <button v-for="k in categories" :key="k.id" type="button" class="gc-chip gc-sub h-[2.15em] text-[0.75em]" :class="category === k.id ? 'gc-sub-on' : ''" :aria-pressed="category === k.id" @click="category = k.id">{{ k.label }}</button>
      </div>
      <span class="text-[0.82em] text-[#5B5470]" aria-live="polite">{{ t.showingNofM(matching.length, inRoom.length) }}</span>
    </div>

    <div class="px-[1em] pt-[0.75em]">
      <div v-if="shown.length" class="grid grid-cols-2 gap-[0.75em]">
        <button v-for="e in shown" :key="e.target.id" type="button" class="flex flex-col overflow-hidden rounded-[1em] border border-[#E7E2EF] bg-white text-start" @click="emit('open', e.target)">
          <span class="relative block h-[8.75em] bg-[#E9E4DA]">
            <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
            <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[1.8em] w-[1.8em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.5" aria-hidden="true" />
            <span v-if="e.code" class="absolute left-[0.6em] top-[0.6em] rounded-[0.4em] bg-white/90 px-[0.5em] py-[0.2em] text-[0.7em] font-bold tracking-[0.04em]">{{ e.code }}</span>
          </span>
          <span class="flex flex-col gap-[0.25em] p-[0.75em]">
            <strong class="text-[0.88em] leading-[1.3]">{{ e.title }}</strong>
            <span v-if="e.line" class="text-[0.75em] text-[#5B5470]">{{ e.line }}</span>
          </span>
        </button>
      </div>
      <div v-else class="flex flex-col items-center gap-[0.75em] px-[0.5em] py-[2em]">
        <span class="text-[0.88em] text-[#5B5470]">{{ t.noExhibitMatch }}</span>
        <button type="button" class="h-[2.75em] rounded-[0.75em] border border-[#D8D0E6] bg-white px-[1.1em] text-[0.82em] font-semibold" @click="reset">{{ t.clearFilters }}</button>
      </div>
      <button v-if="matching.length > shown.length" type="button" class="mt-[0.9em] h-[3em] w-full rounded-[0.9em] border border-[#D8D0E6] bg-white text-[0.88em] font-bold" @click="limit += PAGE">
        {{ t.moreExhibits }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.gc {
  background: #f7f4fb;
  color: #030712;
}
.gc-row {
  margin: 0 -1em;
  display: flex;
  gap: 0.5em;
  overflow-x: auto;
  padding: 0 1em;
  scrollbar-width: none;
}
.gc-chip {
  flex: none;
  white-space: nowrap;
  border-radius: 999px;
  border: 1.5px solid #d8d0e6;
  background: #fff;
  padding: 0 1.1em;
  font-weight: 600;
  color: #030712;
}
.gc-on {
  border-color: #030712;
  background: #030712;
  color: #fff;
}
.gc-sub {
  color: #3a3450;
}
.gc-sub-on {
  border-color: #4c1d8b;
  background: #ede7f7;
  color: #4c1d8b;
}
</style>
