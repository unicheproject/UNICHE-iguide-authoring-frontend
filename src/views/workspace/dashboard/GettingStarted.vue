<script setup lang="ts">
/**
 * The five-step guide of a Project without content (`12` §3 Dashboard, D-070), shown instead of the status card. A
 * step is done from what exists; the first open step is highlighted and holds the one action. Pages are not
 * available yet (GAPS.md G-009), so that step is shown greyed with the reason.
 */
import { computed } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import { Check } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { sectionLocation } from "@/workspace/sections";

const props = defineProps<{ projectId: string; places: number; pois: number; menuItems: number }>();

interface Step {
  title: string;
  text: string;
  action?: string;
  to?: RouteLocationRaw;
  done: boolean;
  unavailable?: string;
}

const steps = computed<Step[]>(() => [
  {
    title: "Add a Place",
    text: "The site, building, or area visitors explore. Everything else hangs off a Place.",
    action: "Add a place",
    to: sectionLocation(props.projectId, "places"),
    done: props.places > 0,
  },
  {
    title: "Add Points of Interest",
    text: "The exhibits, stops, and spots inside your Places, with their texts and media.",
    action: "Add a point of interest",
    to: sectionLocation(props.projectId, "pois"),
    done: props.pois > 0,
  },
  {
    title: "Compose a Page",
    text: "The home and info pages of the visitor app.",
    done: false,
    unavailable: "Not available yet",
  },
  {
    title: "Build the Navigation",
    text: "The main menu visitors use to move around the app.",
    action: "Build the menu",
    to: sectionLocation(props.projectId, "navigation"),
    done: props.menuItems > 0,
  },
  {
    title: "Preview",
    text: "See the app as visitors will, on each surface and in each language.",
    action: "Open preview",
    to: sectionLocation(props.projectId, "preview"),
    done: false,
  },
]);

const next = computed(() => steps.value.findIndex((s) => !s.done && !s.unavailable));
</script>

<template>
  <section class="rounded-xl border bg-card px-6 py-5" aria-labelledby="start-heading">
    <h2 id="start-heading" class="text-xl font-bold leading-snug">Get your visitor app started</h2>
    <p class="mt-1.5 max-w-[68ch] text-sm text-gray-700">
      This Project has no content yet. Five steps take it from empty to something visitors can try.
    </p>

    <ol class="mt-4 flex flex-col gap-1.5">
      <li
        v-for="(step, i) in steps"
        :key="step.title"
        class="flex items-start gap-4 rounded-lg px-3.5 py-3"
        :class="i === next ? 'bg-primary/[0.06] ring-1 ring-primary/25' : ''"
        :aria-current="i === next ? 'step' : undefined"
      >
        <span
          class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums"
          :class="
            step.done
              ? 'bg-[#0c6d62] text-white'
              : i === next
                ? 'bg-primary text-primary-foreground'
                : 'border border-gray-300 text-muted-foreground'
          "
          aria-hidden="true"
        >
          <Check v-if="step.done" class="h-3.5 w-3.5" :stroke-width="3" />
          <template v-else>{{ i + 1 }}</template>
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold" :class="step.unavailable ? 'text-muted-foreground' : ''">
            {{ step.title }}
            <span v-if="step.done" class="ml-1.5 text-xs font-semibold text-[#0c6d62]">Done</span>
            <span v-else-if="step.unavailable" class="ml-1.5 text-xs font-semibold">· {{ step.unavailable }}</span>
          </p>
          <p class="mt-0.5 text-sm" :class="step.unavailable ? 'text-muted-foreground' : 'text-gray-700'">{{ step.text }}</p>
        </div>
        <Button v-if="i === next && step.to" as-child size="sm" class="mt-0.5 shrink-0">
          <RouterLink :to="step.to">{{ step.action }}</RouterLink>
        </Button>
        <RouterLink
          v-else-if="step.to && !step.unavailable"
          :to="step.to"
          class="mt-1.5 shrink-0 text-xs font-bold uppercase tracking-[0.06em] text-primary no-underline hover:opacity-75"
        >
          {{ step.done ? "Open" : "Go" }}<span class="sr-only"> to {{ step.title }}</span>
        </RouterLink>
      </li>
    </ol>
  </section>
</template>
