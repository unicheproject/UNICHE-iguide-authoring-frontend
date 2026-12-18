<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import ReorderControls from "@/components/ReorderControls.vue";
import TriggerChips from "@/components/TriggerChips.vue";
import { groupTriggersByTarget, listProjectTriggers, type Trigger } from "@/platform/triggers";
import { saveOrder } from "@/platform/ordering";
import { dropLineClass, useReorder } from "@/workspace/useReorder";
import { useRouter } from "vue-router";
import PageHead from "@/components/PageHead.vue";
import StatusChip from "@/components/StatusChip.vue";
import TranslationDots from "@/components/TranslationDots.vue";
import StatusChangeDialog from "@/components/StatusChangeDialog.vue";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/platform/api";
import {
  changePlaceStatus,
  fetchPlaceReferences,
  listPlaces,
  placeTitle,
  translationCompleteness,
  type Place,
  type ResourceStatus,
} from "@/platform/places";
import { showToast } from "@/stores/toast";
import { handOffActivationErrors, isMissingFieldsError } from "@/workspace/activationHandoff";
import { useCurrentProject } from "@/workspace/currentProject";
import type { ResourceReference } from "@/platform/references";
import { referenceLink } from "@/workspace/referenceLinks";
import { findSection } from "@/workspace/sections";
import { STATUS_FILTER_OPTIONS, choiceFilter, useListFilters, matchesStatus, notArchived, type StatusFilter } from "@/workspace/listFilters";
import ListFilterMenu from "@/components/ListFilterMenu.vue";
import FilterChoiceGroup from "@/components/FilterChoiceGroup.vue";
import SearchLanguageSelect from "@/components/SearchLanguageSelect.vue";
import FeaturedFilterChip from "@/components/FeaturedFilterChip.vue";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import CreatePlaceDialog from "./CreatePlaceDialog.vue";
import { flattenPlaceTree, parentOptions, placeTypeLabel } from "./placeTree";
import { listFloorPlans } from "@/platform/floorPlans";
import { listMaps } from "@/platform/maps";

const section = findSection("places")!;
const project = useCurrentProject();
const router = useRouter();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, error: languagesError, loading: languagesLoading } = useProjectLanguages(projectId);

const places = ref<Place[]>([]);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
/** Non-archived triggers by Resource; null when they could not be read, so no chips show. */
const triggersByTarget = ref<Map<string, Trigger[]> | null>(null);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  loadError.value = null;
  try {
    const signal = controller.signal;
    // The chips are a hint: a failure to read them must not hide the list.
    const triggers = listProjectTriggers(projectId.value, signal).catch(() => null);
    places.value = await listPlaces(projectId.value, signal);
    triggersByTarget.value = groupTriggersByTarget(await triggers, "PLACE");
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

// Maps and floor plans live in their area (D-113, D-114); the ones attached to none are still reachable from here.
const unattached = ref<{ maps: number; plans: number }>({ maps: 0, plans: 0 });
watch(
  projectId,
  async (id) => {
    try {
      const [maps, plans] = await Promise.all([listMaps(id), listFloorPlans(id)]);
      unattached.value = {
        maps: maps.filter((m) => !m.placeId && m.status !== "ARCHIVED").length,
        plans: plans.filter((f) => !f.placeId && f.status !== "ARCHIVED").length,
      };
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
    }
  },
  { immediate: true },
);

const statusFilter = ref<StatusFilter>("CURRENT");
const query = ref("");
const filters = useListFilters();
const { featuredOnly, searchLanguage } = filters;
/** The filters in force, shown as chips beside the Filters button. */
const activeFilters = computed(() => [
  ...choiceFilter("status", "Status", statusFilter, STATUS_FILTER_OPTIONS, "CURRENT"),
  ...filters.active(languages.value),
]);

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

const rows = computed(() => {
  const q = normalize(query.value.trim());
  return flattenPlaceTree(places.value).filter(({ place }) => {
    if (!matchesStatus(statusFilter.value, place.status, place.hasWorkingCopy)) return false;
    if (featuredOnly.value && !place.featured) return false;
    if (!q) return true;
    const haystack = [place.slug, ...filters.texts(place.translations, "title")];
    return haystack.some((text) => normalize(text).includes(q));
  });
});

const defaultLanguageInfo = computed(() => languages.value.find((l) => l.isDefault) ?? null);
const createOptions = computed(() => parentOptions(places.value, defaultLanguage.value));
const noLanguages = computed(() => !languagesLoading.value && !languagesError.value && !languages.value.length);

const countText = computed(() => {
  const total = places.value.length;
  const noun = total === 1 ? "place" : "places";
  return rows.value.length === total ? `${total} ${noun}` : `${rows.value.length} of ${total} ${noun}`;
});

// Lifecycle actions -----------------------------------------------------------------------------------

const creating = ref(false);
const pendingId = ref<string | null>(null);
const confirm = ref<{ place: Place; target: ResourceStatus; blockedBy?: ResourceReference[] } | null>(null);

function title(place: Place): string {
  return placeTitle(place, null, defaultLanguage.value);
}

function toggleLabel(place: Place): string {
  return place.status === "DRAFT" ? "Activate" : place.status === "ACTIVE" ? "Deactivate" : "Restore";
}

function onToggle(place: Place) {
  if (place.status === "DRAFT") void transition(place, "ACTIVE");
  else if (place.status === "ACTIVE") confirm.value = { place, target: "DRAFT" };
  else void transition(place, "DRAFT");
}

async function transition(place: Place, target: ResourceStatus) {
  pendingId.value = place.id;
  try {
    const updated = await changePlaceStatus(projectId.value, place.id, target, place.version);
    places.value = places.value.map((p) => (p.id === updated.id ? updated : p));
    confirm.value = null;
    const messages: Record<ResourceStatus, [string, string]> = {
      ACTIVE: ["Activated", `${title(updated)} is complete and visible to visitors.`],
      DRAFT: place.status === "ARCHIVED"
        ? ["Restored", `${title(updated)} is a draft again.`]
        : ["Deactivated", `${title(updated)} is a draft again and no longer visible to visitors.`],
      ARCHIVED: ["Archived", `${title(updated)} is archived.`],
    };
    const [heading, body] = messages[target];
    showToast(heading, body, target === "ACTIVE" ? "success" : "warning");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "RESOURCE_IN_USE" && confirm.value) {
      confirm.value = { ...confirm.value, blockedBy: (e.body.references as ResourceReference[]) ?? [] };
      return;
    }
    confirm.value = null;
    if (isMissingFieldsError(e)) {
      // The editor shows every missing field and focuses the first (`12` §3, DECISIONS.md D-036).
      handOffActivationErrors(place.id, e);
      showToast("Cannot activate yet", `${title(place)} opens at the first missing field.`, "error");
      openEditor(place);
    } else if (e.code === "VERSION_CONFLICT") {
      showToast("The place changed meanwhile", "The list was reloaded; check it and try again.", "warning");
      void load();
    } else {
      showToast("The change was not saved", e.platformUnavailable ? "The UNICHE platform is not reachable." : e.message, "error");
    }
  } finally {
    pendingId.value = null;
  }
}

// A trigger that opens the place being changed links to its editor's "How visitors reach it" card.
const toReference = (r: ResourceReference) =>
  referenceLink(projectId.value, r, confirm.value && { resourceType: "PLACE", resourceId: confirm.value.place.id });

function openEditor(place: Place) {
  void router.push({ name: "place-editor", params: { projectId: projectId.value, placeId: place.id } });
}

function onCreated(place: Place) {
  creating.value = false;
  showToast("Area created", "It is a draft. Choose what it is in Area setup, add its texts, then activate it.");
  openEditor(place);
}

const confirmCopy = computed(() => {
  const c = confirm.value;
  if (!c) return null;
  return c.target === "ARCHIVED"
    ? {
        heading: `Archive ${title(c.place)}?`,
        body: "An archived place leaves the visitor app and the default lists. Restoring it makes it a draft again.",
        action: "Archive",
      }
    : {
        heading: `Deactivate ${title(c.place)}?`,
        body: "Visitors stop seeing it on their next refresh. It becomes a draft you can edit.",
        action: "Deactivate",
      };
});
// Manual order (spec 12 section 3); off while a search or filter hides rows (DECISIONS.md D-017).
const reorder = useReorder<Place>({
  items: places,
  // Siblings as the tree shows them: a Place whose parent is not in the list sits at the top level.
  siblingKey: (place) => (place.parentPlaceId && places.value.some((p) => p.id === place.parentPlaceId) ? place.parentPlaceId : null),
  save: (ids) => saveOrder(projectId.value, "places", ids),
  title: (place) => title(place),
  canReorder: computed(() => !query.value.trim() && !featuredOnly.value && (statusFilter.value === "CURRENT" || statusFilter.value === "ALL")),
  shown: (item) => statusFilter.value !== "CURRENT" || notArchived(item),
  reload: load,
});
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle">
      <template #actions>
        <Button variant="brand" :disabled="!defaultLanguageInfo" @click="creating = true">New area</Button>
      </template>
    </PageHead>

    <p v-if="unattached.maps || unattached.plans" class="mb-4 rounded-lg border border-dashed bg-card px-4 py-2.5 text-xs text-gray-700">
      Not attached to any area:
      <RouterLink v-if="unattached.maps" :to="{ name: 'maps', params: { projectId } }" class="font-bold text-primary">
        {{ unattached.maps }} {{ unattached.maps === 1 ? "map" : "maps" }}</RouterLink
      ><template v-if="unattached.maps && unattached.plans"> and </template>
      <RouterLink v-if="unattached.plans" :to="{ name: 'floor-plans', params: { projectId } }" class="font-bold text-primary">
        {{ unattached.plans }} {{ unattached.plans === 1 ? "floor plan" : "floor plans" }}</RouterLink
      >. Open one to attach it to an area under "Linked Place".
    </p>

    <div
      v-if="noLanguages"
      class="mb-5 flex flex-wrap items-center gap-3.5 rounded-lg border-l-[3px] border-l-[#855400] bg-[rgba(154,98,0,0.07)] px-4 py-3.5 text-sm"
    >
      <div class="min-w-[min(100%,16.25rem)] flex-1">
        <strong class="mb-0.5 block text-sm font-bold">Add a language first</strong>
        <span class="text-gray-700">Every place has its title and texts per language, starting with the default language.</span>
      </div>
      <RouterLink
        :to="{ name: 'project-languages', params: { projectId } }"
        class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-primary"
      >
        Set up languages
      </RouterLink>
    </div>

    <div
      v-if="loadError"
      role="alert"
      class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4"
    >
      <strong class="block text-sm font-bold text-destructive">
        {{ loadError.platformUnavailable ? "The UNICHE platform is not reachable" : "The places could not be loaded" }}
      </strong>
      <p v-if="loadError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ loadError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <div v-else class="overflow-hidden rounded-lg border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <div class="flex flex-wrap items-center gap-2.5 border-b px-4 py-3.5">
        <label for="places-search" class="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">Search</label>
        <input
          id="places-search"
          v-model="query"
          type="search"
          placeholder="Search titles"
          class="w-full flex-none rounded-lg border-[1.5px] px-3 py-2 text-sm focus:border-primary focus:outline-none sm:w-[18rem]"
        />
        <ListFilterMenu :active="activeFilters">
          <FilterChoiceGroup v-model="statusFilter" legend="Status" :options="STATUS_FILTER_OPTIONS" />
          <FeaturedFilterChip v-model="featuredOnly" />
          <SearchLanguageSelect v-model="searchLanguage" :languages="languages" />
        </ListFilterMenu>
        <span class="ml-auto text-xs text-muted-foreground">
          {{ reorder.enabled || reorder.saving ? "Sorted by order · drag to reorder" : "Clear the search and filters to reorder" }}
        </span>
        <p class="sr-only" aria-live="polite">{{ reorder.announcement }}</p>
      </div>

      <div v-if="loading" class="animate-skeleton" role="status" aria-busy="true" aria-label="Loading places">
        <div v-for="n in 4" :key="n" class="flex items-center gap-3.5 border-b border-gray-100 px-4 py-4">
          <div class="h-[0.8125rem] w-1/3 rounded bg-[#e2e3e7]"></div>
          <div class="flex-1"></div>
          <div class="h-2.5 w-[5.625rem] rounded bg-[#eceef1]"></div>
        </div>
      </div>

      <div v-else-if="rows.length" class="overflow-x-auto">
        <table class="w-full min-w-[35rem] table-fixed border-collapse">
          <thead>
            <tr>
              <th class="th w-14 px-2"><span class="sr-only">Order</span></th>
              <th class="th w-[41%] px-4">Title</th>
              <th class="th w-[15%] px-3">Status</th>
              <th class="th w-[14%] px-3">Translations</th>
              <th class="th w-[30%] px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ place, depth } in rows" :key="place.id"
              class="hover:bg-muted"
              :class="dropLineClass(reorder.dropLine(place))"
              @dragover="reorder.dragOver(place, $event)"
              @drop="reorder.drop(place, $event)"
            >
              <td class="td px-2"><ReorderControls :reorder="reorder" :item="place" :title="title(place)" /></td>
              <td class="td px-4">
                <div class="flex flex-wrap items-center gap-2" :style="{ paddingLeft: `${depth * 1.125}rem` }">
                  <span v-if="depth" class="text-gray-300" aria-hidden="true">↳</span>
                  <RouterLink
                    :to="{ name: 'place-editor', params: { projectId, placeId: place.id } }"
                    class="text-left text-sm font-semibold no-underline hover:text-primary"
                    :class="place.status === 'ARCHIVED' ? 'text-muted-foreground' : 'text-foreground'"
                  >
                    {{ title(place) }}
                  </RouterLink>
                  <span class="rounded-full border bg-muted px-2 py-0.5 text-2xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
                    {{ placeTypeLabel(place.type) }}
                  </span>
                </div>
                <div class="mt-0.5 break-words text-xs text-gray-500" :style="{ paddingLeft: `${depth * 1.125}rem` }">
                  {{ formatDate(place.updatedAt) }}
                </div>
                <div v-if="triggersByTarget" :style="{ paddingLeft: `${depth * 1.125}rem` }">
                  <TriggerChips :triggers="triggersByTarget.get(place.id) ?? []" />
                </div>
              </td>
              <td class="td px-3">
                <StatusChip :status="place.status" />
                <StatusChip
                  v-if="place.hasWorkingCopy"
                  status="PENDING"
                  label="Pending changes"
                  class="ml-1"
                  title="Has pending changes that visitors do not see yet"
                />
              </td>
              <td class="td px-3">
                <TranslationDots :languages="languages" :completeness="(code) => translationCompleteness(place, code)" />
              </td>
              <td class="td px-4">
                <div class="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    class="whitespace-nowrap rounded-full border bg-muted px-3 py-1.5 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700 disabled:opacity-50"
                    :disabled="pendingId === place.id"
                    @click="onToggle(place)"
                  >
                    {{ toggleLabel(place) }}
                  </button>
                  <button
                    v-if="place.status !== 'ARCHIVED'"
                    type="button"
                    class="whitespace-nowrap text-2xs font-bold uppercase tracking-[0.06em] text-destructive disabled:opacity-50"
                    :disabled="pendingId === place.id"
                    @click="confirm = { place, target: 'ARCHIVED' }"
                  >
                    Archive
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="px-6 py-12 text-center">
        <p class="mx-auto mb-4 max-w-[26.25rem] text-sm text-muted-foreground">
          {{
            places.length
              ? "No place matches the search or the filters."
              : "Places are physical or conceptual locations, from a whole region down to a single room. Points of Interest and Routes are organized under them."
          }}
        </p>
        <Button v-if="!places.length" variant="brand" :disabled="!defaultLanguageInfo" @click="creating = true">
          New area
        </Button>
      </div>

      <div class="border-t border-gray-100 px-4 py-3 text-xs text-muted-foreground">{{ countText }}</div>
    </div>

    <CreatePlaceDialog
      v-if="creating && defaultLanguageInfo"
      :project-id="projectId"
      :default-language="defaultLanguageInfo"
      :parent-options="createOptions"
      @close="creating = false"
      @created="onCreated"
    />

    <StatusChangeDialog
      v-if="confirm && confirmCopy"
      :heading="confirmCopy.heading"
      :body="confirmCopy.body"
      :action-label="confirmCopy.action"
      :danger="confirm.target === 'ARCHIVED'"
      :busy="pendingId === confirm.place.id"
      :load-references="() => fetchPlaceReferences(projectId, confirm!.place.id)"
      :blocked-by="confirm.blockedBy ?? null"
      :link-for="toReference"
      @close="confirm = null"
      @confirm="transition(confirm.place, confirm.target)"
    />
  </main>
</template>

<style scoped>
.th {
  border-bottom: 1px solid #e5e7eb;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
  text-align: left;
  font-size: 0.625rem;
  font-weight: 800;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #6b7280;
}
.th.text-right {
  text-align: right;
}
.td {
  border-bottom: 1px solid #f3f4f6;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
  vertical-align: top;
}
</style>
