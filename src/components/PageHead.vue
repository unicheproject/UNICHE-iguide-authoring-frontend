<script setup lang="ts">
/**
 * Page head of the mockup: 24px title, optional status chip and pending-changes chip on the same line, muted
 * subtitle, actions on the right. Pinned to the top of the page while the rest scrolls (D-078), unless `pinned` is
 * false because a parent pins it together with more, as the editor shell does with its breadcrumb.
 */
import { ref } from "vue";
import StatusChip from "@/components/StatusChip.vue";
import { PINNED_HEAD_CLASS, PINNED_HEAD_STUCK_CLASS, usePinnedHead } from "@/workspace/usePinnedHead";

const props = withDefaults(defineProps<{ title: string; subtitle?: string; status?: string; pending?: string; pinned?: boolean }>(), {
  pinned: true,
});

const head = ref<HTMLElement | null>(null);
// An unpinned head measures nothing, so it never clears the scroll padding its pinning parent set.
const { stuck } = usePinnedHead(props.pinned ? head : ref(null));
</script>

<template>
  <div
    ref="head"
    :class="pinned ? [PINNED_HEAD_CLASS, 'mb-2.5 pb-3', stuck ? PINNED_HEAD_STUCK_CLASS : 'border-b border-transparent'] : 'mb-5'"
  >
    <div class="flex flex-wrap items-start gap-5">
      <div class="min-w-[min(100%,18.75rem)] flex-1">
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold leading-tight tracking-[-0.01em]">{{ title }}</h1>
          <StatusChip v-if="status" :status="status" size="page" />
          <StatusChip v-if="pending" status="PENDING" :label="pending" size="page" />
        </div>
        <p v-if="subtitle" class="mt-1 max-w-[47.5rem] text-sm text-muted-foreground">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2.5">
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>
