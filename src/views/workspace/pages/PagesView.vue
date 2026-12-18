<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import ReorderControls from "@/components/ReorderControls.vue";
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
import type { ResourceStatus } from "@/platform/places";
import { listNavigations, type Navigation } from "@/platform/navigation";
import { changePageStatus, fetchPageReferences, listPages, pageCompleteness, pageTitle, PAGE_LAYOUTS, type CmsPage } from "@/platform/pages";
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
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import CreatePageDialog from "./CreatePageDialog.vue";

/*
 * Pages (`12` §3 Pages, `03` §12; DECISIONS.md D-127): every Page of the Project in its manual order, with its
 * sections, the menus that open it, status and translations. A row opens the Page builder.
 */
const section = findSection("pages")!;
const project = useCurrentProject();
const router = useRouter();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, error: languagesError, loading: languagesLoading } = useProjectLanguages(projectId);

const pages = ref<CmsPage[]>([]);
/** The menus, to show which open each Page; empty when they could not be read. */
const menus = ref<Navigation[]>([]);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  loadError.value = null;
  try {
    const signal = controller.signal;
    // The menus are a hint: a failure to read them must not hide the list.
    const navigations = listNavigations(projectId.value, signal).catch(() => [] as Navigation[]);
    pages.value = await listPages(projectId.value, signal);
    menus.value = await navigations;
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

const statusFilter = ref<StatusFilter>("CURRENT");
const query = ref("");
const filters = useListFilters();
const { searchLanguage } = filters;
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
  return [...pages.value]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((page) => {
      if (!matchesStatus(statusFilter.value, page.status, page.hasWorkingCopy)) return false;
      if (!q) return true;
      const haystack = [page.slug, ...filters.texts(page.translations, "title")];
      return haystack.some((text) => normalize(text).includes(q));
    });
});

const defaultLanguageInfo = computed(() => languages.value.find((l) => l.isDefault) ?? null);
const noLanguages = computed(() => !languagesLoading.value && !languagesError.value && !languages.value.length);

const countText = computed(() => {
  const total = pages.value.length;
  const noun = total === 1 ? "page" : "pages";
  return rows.value.length === total ? `${total} ${noun}` : `${rows.value.length} of ${total} ${noun}`;
});

const MENU_NAMES = { PRIMARY: "Main menu", FOOTER: "Footer" } as const;

function facts(page: CmsPage): string {
  const n = page.components.length;
  const layout = PAGE_LAYOUTS.find((l) => l.value === page.layout)?.label ?? page.layout;
  return `${n === 1 ? "1 section" : `${n} sections`} · ${layout} layout`;
}

/** The menus with an item opening the Page. */
function inMenus(page: CmsPage): string[] {
  return menus.value.filter((m) => m.items.some((i) => i.itemType === "PAGE" && i.targetPageId === page.id)).map((m) => MENU_NAMES[m.context]);
}

// Lifecycle actions -----------------------------------------------------------------------------------

const creating = ref(false);
const pendingId = ref<string | null>(null);
const confirm = ref<{ page: CmsPage; target: ResourceStatus; blockedBy?: ResourceReference[] } | null>(null);

const title = (page: CmsPage) => pageTitle(page, defaultLanguage.value);

function toggleLabel(page: CmsPage): string {
  return page.status === "DRAFT" ? "Activate" : page.status === "ACTIVE" ? "Deactivate" : "Restore";
}

function onToggle(page: CmsPage) {
  if (page.status === "DRAFT") void transition(page, "ACTIVE");
  else if (page.status === "ACTIVE") confirm.value = { page, target: "DRAFT" };
  else void transition(page, "DRAFT");
}

async function transition(page: CmsPage, target: ResourceStatus) {
  pendingId.value = page.id;
  try {
    const updated = await changePageStatus(projectId.value, page.id, target, page.version);
    pages.value = pages.value.map((r) => (r.id === updated.id ? updated : r));
    confirm.value = null;
    const messages: Record<ResourceStatus, [string, string]> = {
      ACTIVE: ["Activated", `${title(updated)} is complete and visible to visitors.`],
      DRAFT: page.status === "ARCHIVED"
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
      handOffActivationErrors(page.id, e);
      showToast("Cannot activate yet", `${title(page)} opens at the first missing field.`, "error");
      void router.push({ name: "page-editor", params: { projectId: projectId.value, pageId: page.id } });
    } else if (e.code === "VERSION_CONFLICT") {
      showToast("It changed meanwhile", "The list was reloaded; check it and try again.", "warning");
      void load();
    } else {
      showToast("The change was not saved", e.platformUnavailable ? "The UNICHE platform is not reachable." : e.message, "error");
    }
  } finally {
    pendingId.value = null;
  }
}

const toReference = (r: ResourceReference) => referenceLink(projectId.value, r);

function onCreated(page: CmsPage) {
  creating.value = false;
  showToast("Page created", "It is a draft. Add its sections, then activate it.");
  void router.push({ name: "page-editor", params: { projectId: projectId.value, pageId: page.id } });
}

const confirmCopy = computed(() => {
  const c = confirm.value;
  if (!c) return null;
  return c.target === "ARCHIVED"
    ? { heading: `Archive ${title(c.page)}?`, body: "An archived page leaves the visitor app and the default lists. Restoring it makes it a draft again.", action: "Archive" }
    : { heading: `Deactivate ${title(c.page)}?`, body: "Visitors stop seeing it on their next refresh. It becomes a draft you can edit.", action: "Deactivate" };
});
// Manual order (spec 12 section 3); off while a search or filter hides rows (DECISIONS.md D-017).
const reorder = useReorder<CmsPage>({
  items: pages,
  save: (ids) => saveOrder(projectId.value, "pages", ids),
  title: (page) => title(page),
  canReorder: computed(() => !query.value.trim() && (statusFilter.value === "CURRENT" || statusFilter.value === "ALL")),
  shown: (item) => statusFilter.value !== "CURRENT" || notArchived(item),
  reload: load,
});
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle">
      <template #actions>
        <Button variant="brand" :disabled="!defaultLanguageInfo" @click="creating = true">New page</Button>
      </template>
    </PageHead>

    <div
      v-if="noLanguages"
      class="mb-5 flex flex-wrap items-center gap-3.5 rounded-lg border-l-[3px] border-l-[#855400] bg-[rgba(154,98,0,0.07)] px-4 py-3.5 text-sm"
    >
      <div class="min-w-[min(100%,16.25rem)] flex-1">
        <strong class="mb-0.5 block text-sm font-bold">Add a language first</strong>
        <span class="text-gray-700">Every page has its title and texts per language, starting with the default language.</span>
      </div>
      <RouterLink :to="{ name: 'project-languages', params: { projectId } }" class="whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-primary">
        Set up languages
      </RouterLink>
    </div>

    <div v-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">
        {{ loadError.platformUnavailable ? "The UNICHE platform is not reachable" : "The pages could not be loaded" }}
      </strong>
      <p class="mt-1 text-sm text-gray-700">{{ loadError.message }}</p>
      <p v-if="loadError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ loadError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <div v-else class="overflow-hidden rounded-lg border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <div class="flex flex-wrap items-center gap-2.5 border-b px-4 py-3.5">
        <label for="pages-search" class="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">Search</label>
        <input
          id="pages-search"
          v-model="query"
          type="search"
          placeholder="Search titles"
          class="w-full flex-none rounded-lg border-[1.5px] px-3 py-2 text-sm focus:border-primary focus:outline-none sm:w-[18rem]"
        />
        <ListFilterMenu :active="activeFilters">
          <FilterChoiceGroup v-model="statusFilter" legend="Status" :options="STATUS_FILTER_OPTIONS" />
          <SearchLanguageSelect v-model="searchLanguage" :languages="languages" />
        </ListFilterMenu>
        <span class="ml-auto text-xs text-muted-foreground">
          {{ reorder.enabled || reorder.saving ? "Sorted by order · drag to reorder" : "Clear the search and filters to reorder" }}
        </span>
        <p class="sr-only" aria-live="polite">{{ reorder.announcement }}</p>
      </div>

      <div v-if="loading" class="animate-skeleton" role="status" aria-busy="true" aria-label="Loading pages">
        <div v-for="n in 3" :key="n" class="flex items-center gap-3.5 border-b border-gray-100 px-4 py-4">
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
            <tr v-for="page in rows" :key="page.id"
              class="hover:bg-muted"
              :class="dropLineClass(reorder.dropLine(page))"
              @dragover="reorder.dragOver(page, $event)"
              @drop="reorder.drop(page, $event)"
            >
              <td class="td px-2"><ReorderControls :reorder="reorder" :item="page" :title="title(page)" /></td>
              <td class="td px-4">
                <div class="flex flex-wrap items-center gap-2">
                  <RouterLink
                    :to="{ name: 'page-editor', params: { projectId, pageId: page.id } }"
                    class="text-left text-sm font-semibold no-underline hover:text-primary"
                    :class="page.status === 'ARCHIVED' ? 'text-muted-foreground' : 'text-foreground'"
                  >
                    {{ title(page) }}
                  </RouterLink>
                  <span
                    v-for="m in inMenus(page)"
                    :key="m"
                    class="rounded-full border bg-muted px-2 py-0.5 text-2xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground"
                  >
                    {{ m }}
                  </span>
                </div>
                <div class="mt-0.5 break-words text-xs text-gray-500">
                  {{ facts(page) }} · {{ formatDate(page.updatedAt) }}
                </div>
              </td>
              <td class="td px-3">
                <StatusChip :status="page.status" />
                <StatusChip
                  v-if="page.hasWorkingCopy"
                  status="PENDING"
                  label="Pending changes"
                  class="ml-1"
                  title="Has pending changes that visitors do not see yet"
                />
              </td>
              <td class="td px-3">
                <TranslationDots :languages="languages" :completeness="(code) => pageCompleteness(page, code, defaultLanguage)" />
              </td>
              <td class="td px-4">
                <div class="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    class="whitespace-nowrap rounded-full border bg-muted px-3 py-1.5 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700 disabled:opacity-50"
                    :disabled="pendingId === page.id"
                    @click="onToggle(page)"
                  >
                    {{ toggleLabel(page) }}
                  </button>
                  <button
                    v-if="page.status !== 'ARCHIVED'"
                    type="button"
                    class="whitespace-nowrap text-2xs font-bold uppercase tracking-[0.06em] text-destructive disabled:opacity-50"
                    :disabled="pendingId === page.id"
                    @click="confirm = { page, target: 'ARCHIVED' }"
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
            pages.length
              ? "No page matches the search or the filters."
              : "Pages are the screens of the visitor app you compose yourself, such as a home page or a visit-information page, from sections the Template offers."
          }}
        </p>
        <Button v-if="!pages.length" variant="brand" :disabled="!defaultLanguageInfo" @click="creating = true">New page</Button>
      </div>

      <div class="border-t border-gray-100 px-4 py-3 text-xs text-muted-foreground">{{ countText }}</div>
    </div>

    <CreatePageDialog
      v-if="creating && defaultLanguageInfo"
      :project-id="projectId"
      :default-language="defaultLanguageInfo"
      @close="creating = false"
      @created="onCreated"
    />

    <StatusChangeDialog
      v-if="confirm && confirmCopy"
      :heading="confirmCopy.heading"
      :body="confirmCopy.body"
      :action-label="confirmCopy.action"
      :danger="confirm.target === 'ARCHIVED'"
      :busy="pendingId === confirm.page.id"
      :load-references="() => fetchPageReferences(projectId, confirm!.page.id)"
      :blocked-by="confirm.blockedBy ?? null"
      :link-for="toReference"
      @close="confirm = null"
      @confirm="transition(confirm.page, confirm.target)"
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
