<script setup lang="ts" generic="T extends Orderable">
/**
 * The reorder handle of one list row (D-098): dragged with the pointer, and, focused, moved with the Up and Down arrow
 * keys, the keyboard alternative AGENTS.md section 4 rule 7 asks for, without separate arrow buttons. The row itself
 * is the drop target (`dragover`, `drop` from `useReorder`). Hidden while the list cannot be reordered, such as
 * during a search.
 */
import { nextTick, ref, watch } from "vue";
import type { Orderable, Reorder } from "@/workspace/useReorder";

const props = defineProps<{
  reorder: Reorder<T>;
  item: T;
  /** The row's name for the handle's accessible label. */
  title: string;
}>();

const handle = ref<HTMLElement | null>(null);
/** Whether the last move came from this handle's keys, so focus returns to it once the order is saved. */
let moved = false;

function onKey(event: KeyboardEvent) {
  const delta = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
  if (!delta) return;
  event.preventDefault();
  if (!props.reorder.enabled || props.reorder.saving || !props.reorder.canMove(props.item, delta)) return;
  moved = true;
  props.reorder.moveBy(props.item, delta);
}

// The row moves while the order saves, which can drop focus; put it back on the moved row's handle. A span, not a
// button, because Firefox starts no drag from a button.
watch(
  () => props.reorder.saving,
  async (saving) => {
    if (saving || !moved) return;
    moved = false;
    await nextTick();
    handle.value?.focus();
  },
);
</script>

<template>
  <span
    v-if="reorder.enabled || reorder.saving"
    ref="handle"
    role="button"
    tabindex="0"
    class="inline-block cursor-grab select-none rounded px-1 text-base leading-none text-gray-400 outline-offset-2 hover:text-gray-700 focus-visible:text-primary active:cursor-grabbing"
    :class="{ 'opacity-40': reorder.saving }"
    :draggable="reorder.enabled"
    :aria-disabled="reorder.saving ? 'true' : undefined"
    :aria-label="`Reorder ${title}`"
    aria-description="Drag, or press the Up and Down arrow keys, to move it."
    title="Drag to reorder"
    @dragstart="reorder.dragStart(item, $event)"
    @dragend="reorder.dragEnd()"
    @keydown="onKey"
  >
    <span aria-hidden="true">⠿</span>
  </span>
</template>
