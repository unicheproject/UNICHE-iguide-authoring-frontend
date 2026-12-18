<script setup lang="ts">
/*
 * The museum's collection on the web with the Gallery House theme (owner design "Gallery House — συλλογή web",
 * D-155): the crumbs, "Collection" and what it holds, "See on the floor plan"; a filter card (search by name or code,
 * the rooms, the Categories in place of the design's materials, G-047); how many show; four across, twelve at a time.
 */
import { computed, toRef } from "vue";
import { Grid3x3, LayoutGrid, Search } from "lucide-vue-next";
import { previewStrings } from "@/components/preview/strings";
import type { PreviewTarget } from "@/workspace/preview";
import type { PreviewContext } from "@/workspace/previewModels";
import { useCollection } from "../useCollection";
import "./web.css";

const props = defineProps<{ ctx: PreviewContext; museumId: string }>();
const emit = defineEmits<{ open: [target: PreviewTarget]; home: []; plan: [] }>();
const t = computed(() => previewStrings(props.ctx.language));
const { c, rooms, categories, q, room, category, PAGE, limit, inRoom, matching, shown, reset } = useCollection(toRef(props, "ctx"), toRef(props, "museumId"));
</script>

<template>
  <article class="gw pb-[3em] pt-[1.8em]">
    <div class="gw-page flex flex-col gap-[1.3em]">
      <nav class="gw-crumbs" :aria-label="t.home"><button type="button" @click="emit('home')">{{ t.home }}</button><span aria-hidden="true">›</span><span>{{ t.collection }}</span></nav>
      <div class="flex items-end justify-between gap-[1em]">
        <div class="flex flex-col gap-[0.4em]">
          <h1 class="gw-h1">{{ t.collection }}</h1>
          <span class="gw-muted text-[1em]">{{ t.collectionLine(c.exhibits.length, rooms.length, c.floors.length) }}</span>
        </div>
        <button type="button" class="gw-card flex h-[3.2em] flex-none items-center gap-[0.5em] px-[1.2em] text-[0.92em] font-bold" @click="emit('plan')">
          <Grid3x3 class="h-[1.1em] w-[1.1em] text-[#4C1D8B]" aria-hidden="true" />{{ t.seeOnPlan }}
        </button>
      </div>

      <div class="gw-card flex flex-col gap-[0.9em] p-[1.2em]">
        <label class="flex h-[3.1em] items-center gap-[0.6em] rounded-[0.8em] border border-[#D8D0E6] px-[1em]">
          <Search class="h-[1.05em] w-[1.05em] flex-none text-[#5B5470]" aria-hidden="true" />
          <input v-model="q" type="search" :placeholder="t.searchNameOrCode" :aria-label="t.searchNameOrCode" class="w-full min-w-0 bg-transparent outline-none placeholder:text-[#8A84A0]" />
        </label>
        <div v-if="rooms.length > 1" class="flex items-center gap-[1em]">
          <span class="gw-muted w-[6em] flex-none text-[0.72em] font-bold uppercase tracking-[0.08em]">{{ t.room }}</span>
          <div class="flex flex-wrap gap-[0.45em]" role="group" :aria-label="t.roomsLabel">
            <button type="button" class="gw-pill h-[2.5em] text-[0.82em]" :class="{ 'is-on': room === null }" :aria-pressed="room === null" @click="room = null">{{ t.allRooms }}</button>
            <button v-for="r in rooms" :key="r.id" type="button" class="gw-pill h-[2.5em] text-[0.82em]" :class="{ 'is-on': room === r.id }" :aria-pressed="room === r.id" @click="room = r.id">{{ r.label }}</button>
          </div>
        </div>
        <div v-if="categories.length > 1" class="flex items-center gap-[1em]">
          <span class="gw-muted w-[6em] flex-none text-[0.72em] font-bold uppercase tracking-[0.08em]">{{ t.categoryLabel }}</span>
          <div class="flex flex-wrap gap-[0.45em]" role="group" :aria-label="t.allCategories">
            <button type="button" class="gw-pill is-sub h-[2.3em] text-[0.8em]" :class="{ 'is-sub-on': category === null }" :aria-pressed="category === null" @click="category = null">{{ t.allCategories }}</button>
            <button v-for="k in categories" :key="k.id" type="button" class="gw-pill is-sub h-[2.3em] text-[0.8em]" :class="{ 'is-sub-on': category === k.id }" :aria-pressed="category === k.id" @click="category = k.id">{{ k.label }}</button>
          </div>
        </div>
      </div>

      <span class="gw-muted text-[0.88em]" aria-live="polite">{{ t.showingNofM(Math.min(shown.length, matching.length), inRoom.length) }}</span>
      <div v-if="shown.length" class="grid grid-cols-4 gap-[1em]">
        <button v-for="e in shown" :key="e.target.id" type="button" class="gw-card flex flex-col overflow-hidden text-start" @click="emit('open', e.target)">
          <span class="gw-tile h-[11em]">
            <img v-if="e.image" :src="e.image" alt="" class="h-full w-full object-cover" />
            <LayoutGrid v-else class="absolute left-1/2 top-1/2 h-[2em] w-[2em] -translate-x-1/2 -translate-y-1/2 text-[#7A6E5E]" :stroke-width="1.25" aria-hidden="true" />
            <span v-if="e.code" class="absolute left-[0.7em] top-[0.7em] rounded-[0.4em] bg-white/90 px-[0.5em] py-[0.15em] text-[0.75em] font-bold tracking-[0.04em]">{{ e.code }}</span>
          </span>
          <span class="flex flex-col gap-[0.2em] p-[0.9em]"><strong class="leading-snug">{{ e.title }}</strong><span v-if="e.line" class="gw-muted text-[0.8em]">{{ e.line }}</span></span>
        </button>
      </div>
      <div v-else class="flex flex-col items-center gap-[0.8em] py-[2.5em]">
        <span class="gw-muted">{{ t.noExhibitMatch }}</span>
        <button type="button" class="gw-card h-[2.8em] px-[1.2em] text-[0.88em] font-semibold" @click="reset">{{ t.clearFilters }}</button>
      </div>
      <button v-if="matching.length > shown.length" type="button" class="gw-card h-[3.1em] w-full font-bold" @click="limit += PAGE">{{ t.moreExhibits }}</button>
    </div>
  </article>
</template>
