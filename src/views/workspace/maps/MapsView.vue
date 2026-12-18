<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRouter } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import StatusChip from "@/components/StatusChip.vue";
import SectionTabs from "@/components/SectionTabs.vue";
import StatusChangeDialog from "@/components/StatusChangeDialog.vue";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/platform/api";
import { changeMapStatus, fetchMapReferences, listMaps, type GeoMap } from "@/platform/maps";
import { listPlaces, placeTitle, type Place } from "@/platform/places";
import { listPois } from "@/platform/pois";
import type { ResourceReference } from "@/platform/references";
import { showToast } from "@/stores/toast";
import { useCurrentProject } from "@/workspace/currentProject";
import { referenceLink } from "@/workspace/referenceLinks";
import { findSection } from "@/workspace/sections";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import { useStatusActions } from "@/workspace/useStatusActions";
import { notArchived } from "@/workspace/listFilters";
import NewMapDialog from "./NewMapDialog.vue";

const section = findSection("maps")!;
const project = useCurrentProject();
const router = useRouter();
const projectId = computed(() => project.value.id);
const { defaultLanguage } = useProjectLanguages(projectId);

const maps = ref<GeoMap[]>([]);
// Archived maps stay out of the default view (D-099), one click away.
const showArchived = ref(false);
const shownMaps = computed(() => (showArchived.value ? maps.value : maps.value.filter(notArchived)));
const archivedCount = computed(() => maps.value.length - maps.value.filter(notArchived).length);
const places = ref<Place[]>([]);
const placeableCount = ref(0);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  loadError.value = null;
  try {
    const [allMaps, allPlaces, pois] = await Promise.all([
      listMaps(projectId.value, controller.signal),
      listPlaces(projectId.value),
      listPois(projectId.value),
    ]);
    maps.value = allMaps;
    places.value = allPlaces;
    placeableCount.value = [...allPlaces, ...pois].filter((r) => r.status !== "ARCHIVED").length;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e;
  } finally {
    loading.value = false;
  }
}
watch(projectId, load, { immediate: true });
onBeforeUnmount(() => controller?.abort());

const placeName = (id: string | null) => {
  const p = id ? places.value.find((x) => x.id === id) : undefined;
  return p ? placeTitle(p, null, defaultLanguage.value) : null;
};
function meta(m: GeoMap): string {
  const shows = [m.showPois ? "POIs" : "", m.showRoutes ? "Routes" : ""].filter(Boolean).join(" + ") || "nothing";
  const place = placeName(m.placeId);
  return `${place ? `Place: ${place} · ` : ""}${m.placements.length} placed · ${Math.max(0, placeableCount.value - m.placements.length)} unplaced · shows ${shows}`;
}

const actions = useStatusActions<GeoMap>({
  items: maps,
  kind: "map",
  title: (m) => m.internalName,
  change: (m, target) => changeMapStatus(projectId.value, m.id, target, m.version),
  reload: load,
  open: (m) => void router.push({ name: "map-editor", params: { projectId: projectId.value, mapId: m.id } }),
});
const { pendingId, confirm, confirmCopy } = actions;
const toReference = (r: ResourceReference) => referenceLink(projectId.value, r);

const creating = ref(false);
function onCreated(m: GeoMap) {
  creating.value = false;
  showToast("Map created", `${m.internalName}. Place Points of Interest from the list.`);
  void router.push({ name: "map-editor", params: { projectId: projectId.value, mapId: m.id } });
}
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle">
      <template #actions>
        <Button variant="brand" @click="creating = true">New map</Button>
      </template>
    </PageHead>
    <SectionTabs :project-id="projectId" section="maps" />

    <div v-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">The maps could not be loaded</strong>
      <p class="mt-1 text-sm text-gray-700">{{ loadError.message }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <div v-else class="overflow-hidden rounded-lg border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <div v-if="loading" class="animate-skeleton" role="status" aria-busy="true" aria-label="Loading maps">
        <div v-for="n in 2" :key="n" class="border-b border-gray-100 px-4 py-4"><div class="h-[0.8125rem] w-1/3 rounded bg-[#e2e3e7]"></div></div>
      </div>
      <template v-else-if="maps.length">
      <ul>
        <li v-for="m in shownMaps" :key="m.id" class="flex flex-wrap items-center gap-3 border-b border-gray-100 px-4 py-3.5 last:border-b-0 hover:bg-muted">
          <div class="min-w-[min(100%,16.25rem)] flex-1">
            <RouterLink :to="{ name: 'map-editor', params: { projectId, mapId: m.id } }" class="text-sm font-semibold text-foreground no-underline hover:text-primary">
              {{ m.internalName }}
            </RouterLink>
            <div class="mt-0.5 text-xs text-gray-500">{{ meta(m) }} · {{ formatDate(m.updatedAt) }}</div>
          </div>
          <StatusChip :status="m.status" />
          <StatusChip
            v-if="m.hasWorkingCopy"
            status="PENDING"
            label="Pending changes"
            title="Has pending changes that visitors do not see yet"
          />
          <RouterLink :to="{ name: 'map-editor', params: { projectId, mapId: m.id } }" class="text-2xs font-bold uppercase tracking-[0.06em] text-primary no-underline">Open</RouterLink>
          <button
            type="button"
            class="rounded-full border bg-muted px-3 py-1.5 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700 disabled:opacity-50"
            :disabled="pendingId === m.id"
            @click="actions.onToggle(m)"
          >
            {{ actions.toggleLabel(m) }}
          </button>
          <button
            v-if="m.status !== 'ARCHIVED'"
            type="button"
            class="text-2xs font-bold uppercase tracking-[0.06em] text-destructive disabled:opacity-50"
            :disabled="pendingId === m.id"
            @click="actions.ask(m, 'ARCHIVED')"
          >
            Archive
          </button>
        </li>
      </ul>
      <div v-if="archivedCount" class="border-t px-4 py-2.5 text-xs">
        <button type="button" class="font-semibold text-primary underline-offset-2 hover:opacity-75" :aria-pressed="showArchived" @click="showArchived = !showArchived">
          {{ showArchived ? "Hide archived" : `Show archived (${archivedCount})` }}
        </button>
      </div>
      </template>
      <div v-else class="px-6 py-12 text-center">
        <p class="mx-auto mb-4 max-w-[27.5rem] text-sm text-muted-foreground">
          This Project has no geographic map yet. Create one to place Points of Interest and Places by coordinates.
        </p>
        <Button variant="brand" @click="creating = true">New map</Button>
      </div>
    </div>

    <NewMapDialog
      v-if="creating"
      :project-id="projectId"
      :places="places"
      :linked-place-ids="maps.flatMap((m) => (m.placeId ? [m.placeId] : []))"
      :default-language="defaultLanguage"
      @close="creating = false"
      @created="onCreated"
    />

    <StatusChangeDialog
      v-if="confirm && confirmCopy"
      :heading="confirmCopy.heading"
      :body="confirm.target === 'ARCHIVED' ? 'An archived map leaves the visitor app and its Place stops showing it. Restoring it makes it a draft again.' : confirmCopy.body"
      :action-label="confirmCopy.action"
      :danger="confirm.target === 'ARCHIVED'"
      :busy="pendingId === confirm.item.id"
      :load-references="() => fetchMapReferences(projectId, confirm!.item.id)"
      :blocked-by="confirm.blockedBy ?? null"
      :link-for="toReference"
      @close="actions.cancel()"
      @confirm="actions.transition(confirm.item, confirm.target)"
    />
  </main>
</template>
