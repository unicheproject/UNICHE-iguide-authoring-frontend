<script setup lang="ts">
/*
 * Visitor app → Navigation (`12` §3 Navigation editor, `03` §13; DECISIONS.md D-055, backend D-046): the main menu
 * (PRIMARY, a tree) and the footer links (FOOTER, flat), both shared by every surface. Every action saves at once:
 * menus have no lifecycle and no pending changes. Items open a Place, Point of Interest, Route, Guide, or Event; a
 * heading of the main menu opens nothing and groups the items under it. Labels are per language; without one the
 * visitor app shows the target's title. Reordering works by keyboard (move up and down, set the position, indent and
 * outdent), with drag and drop as an addition (`14` §4). A preview on the right draws the menu in the Project's theme.
 */
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue";
import { ArrowDown, ArrowRight, ArrowUp, GripVertical, IndentDecrease, IndentIncrease, Pencil, Plus, X } from "lucide-vue-next";
import AppDialog from "@/components/AppDialog.vue";
import PageHead from "@/components/PageHead.vue";
import ResourcePickerDialog from "@/components/ResourcePickerDialog.vue";
import StatusChip from "@/components/StatusChip.vue";
import DeviceFrame from "@/components/preview/DeviceFrame.vue";
import PreviewApp from "@/components/preview/PreviewApp.vue";
import { SURFACES, type Surface } from "@/components/preview/surfaces";
import type { Pickable, PickerKind } from "@/components/resourcePicker";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/platform/api";
import { listPages, pageTitle, type CmsPage } from "@/platform/pages";
import {
  addNavigationItem,
  createNavigation,
  listNavigations,
  removeNavigationItem,
  reorderNavigation,
  saveNavigationLabel,
  subtree,
  updateNavigationItem,
  type Navigation,
  type NavigationContext,
  type NavigationItem,
  type NavigationItemInput,
  type NavigationTargetType,
} from "@/platform/navigation";
import { askConfirm } from "@/stores/confirm";
import { connection } from "@/stores/connection";
import { showToast } from "@/stores/toast";
import { useCurrentProject } from "@/workspace/currentProject";
import { itemLabel, itemTarget, previewMenu } from "@/workspace/navigationMenu";
import { loadPreviewData, type PreviewData } from "@/workspace/previewData";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { sectionOff, useProjectSettings } from "@/workspace/projectSettings";
import { themeStyle, useProjectTheme } from "@/workspace/projectTheme";
import { findSection, sectionLocation } from "@/workspace/sections";

const section = findSection("navigation")!;
const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const settings = useProjectSettings(projectId);
const theme = useProjectTheme(projectId);

const KINDS: { type: NavigationTargetType; label: string; plural: string; section: string }[] = [
  { type: "PLACE", label: "Place", plural: "Places", section: "places" },
  { type: "POI", label: "Point of interest", plural: "Points of interest", section: "pois" },
  { type: "ROUTE", label: "Route", plural: "Routes", section: "routes" },
  { type: "GUIDE", label: "Guide", plural: "Guides", section: "guides" },
  { type: "EVENT", label: "Event", plural: "Events", section: "events" },
];
const kindOf = (type: NavigationTargetType) => KINDS.find((k) => k.type === type)!;
/** Why a kind's items do not reach visitors, when its capability is off (`03` §2, D-049). */
const kindOff = (type: NavigationTargetType) => sectionOff(settings.value, kindOf(type).section);

// --- Loading ------------------------------------------------------------------------------------

const menus = ref<Navigation[]>([]);
/** The Pages a PAGE item may open (backend D-049); added from the Page builder's "In menus" card. */
const pages = ref<CmsPage[]>([]);
const data = ref<PreviewData | null>(null);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  loading.value = true;
  loadError.value = null;
  try {
    [menus.value, data.value, pages.value] = await Promise.all([
      listNavigations(projectId.value, signal),
      loadPreviewData(projectId.value, signal),
      // The menu stays usable when the Pages cannot be read; their items then show as unavailable.
      listPages(projectId.value, signal).catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") throw e;
        return [] as CmsPage[];
      }),
    ]);
    if (!language.value || !languages.value.some((l) => l.languageCode === language.value)) language.value = defaultLanguage.value;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}
watch(projectId, load, { immediate: true });
onBeforeUnmount(() => controller?.abort());

const languages = computed(() => data.value?.languages ?? []);
const defaultLanguage = computed(() => languages.value.find((l) => l.isDefault)?.languageCode ?? null);
/** The language whose labels the rows show and edit. */
const language = ref<string | null>(null);
const languageName = (code: string | null) => languages.value.find((l) => l.languageCode === code)?.displayName ?? code ?? "";

const context = ref<NavigationContext>("PRIMARY");
const menu = computed(() => menus.value.find((m) => m.context === context.value) ?? null);
const count = (c: NavigationContext) => menus.value.find((m) => m.context === c)?.items.length ?? 0;
const ctx = computed<PreviewContext | null>(() =>
  data.value ? { data: data.value, language: language.value, defaultLanguage: defaultLanguage.value } : null,
);

// --- Saving -------------------------------------------------------------------------------------

const saving = ref(false);
/** Read by screen readers after each change (`14` §4). */
const announcement = ref("");

/** Runs one live write and takes the menu the backend answers; a stale view is reloaded. */
async function write(change: () => Promise<Navigation>, success: string, failure: string): Promise<boolean> {
  saving.value = true;
  try {
    const next = await change();
    menus.value = [...menus.value.filter((m) => m.id !== next.id), next];
    announcement.value = success;
    return true;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "VERSION_CONFLICT") {
      showToast("The menu changed meanwhile", "It was reloaded: check it and try again.", "warning");
      await load();
    } else {
      const fields = Object.values(e.fieldMessages()).join(" ");
      showToast(failure, e.platformUnavailable ? "The UNICHE platform is not reachable." : fields || e.message, "error");
    }
    return false;
  } finally {
    saving.value = false;
  }
}

/** The open menu, created on the first item added to it. */
async function ensureMenu(): Promise<Navigation | null> {
  if (menu.value) return menu.value;
  let created: Navigation | null = null;
  const ok = await write(async () => (created = await createNavigation(projectId.value, context.value)), "", "The menu was not created");
  return ok ? created : null;
}

// --- Rows ---------------------------------------------------------------------------------------

interface Row {
  item: NavigationItem;
  /** The label in the chosen language, empty when it uses the target's title. */
  own: string;
  /** What visitors read in the chosen language. */
  shown: string;
  kind: string;
  targetTitle: string | null;
  targetStatus: string | null;
  warning: string | null;
  siblings: NavigationItem[];
  position: number;
  childCount: number;
}

const rows = computed<Row[]>(() => {
  const m = menu.value;
  const c = ctx.value;
  if (!m || !c) return [];
  return m.items.map((item) => {
    const siblings = m.items.filter((i) => i.parentItemId === item.parentItemId);
    const target = itemTarget(item);
    const record = target ? findTarget(target.type, target.id) : null;
    const own = (language.value && item.labels[language.value]) || "";
    if (item.itemType === "PAGE") return pageRow(item, own, siblings, m);
    let warning: string | null = null;
    if (item.itemType === "GROUP" && defaultLanguage.value && !item.labels[defaultLanguage.value]) {
      warning = `No label in ${languageName(defaultLanguage.value)}: a heading needs one.`;
    } else if (target && !record) {
      warning = "What it opened no longer exists.";
    } else if (target && kindOff(target.type)) {
      warning = `${kindOf(target.type).plural}: ${kindOff(target.type)}. Visitors do not see this item.`;
    } else if (record && record.status !== "ACTIVE") {
      warning = "Visitors see this item once what it opens is active.";
    }
    return {
      item,
      own,
      shown: itemLabel(item, c),
      kind: target ? kindOf(target.type).label : "Heading",
      targetTitle: target ? titleOf({ ...c, language: defaultLanguage.value }, target) : null,
      targetStatus: record?.status ?? null,
      warning,
      siblings,
      position: siblings.indexOf(item),
      childCount: subtree(m, item.id).length - 1,
    };
  });
});

/** A PAGE item: labelled by its own label, else the Page's title in the chosen language, else in the default one. */
function pageRow(item: NavigationItem, own: string, siblings: NavigationItem[], m: Navigation): Row {
  const page = pages.value.find((p) => p.id === item.targetPageId) ?? null;
  const titleIn = (code: string | null) => (page && code && page.translations[code]?.title?.trim()) || "";
  const fallback = (defaultLanguage.value && item.labels[defaultLanguage.value]?.trim()) || "";
  let warning: string | null = null;
  if (!page) warning = "The page it opened no longer exists.";
  else if (sectionOff(settings.value, "pages")) warning = `Pages: ${sectionOff(settings.value, "pages")}. Visitors do not see this item.`;
  else if (page.status !== "ACTIVE") warning = "Visitors see this item once the page is active.";
  return {
    item,
    own,
    shown: own.trim() || titleIn(language.value) || fallback || titleIn(defaultLanguage.value),
    kind: "Page",
    targetTitle: page ? pageTitle(page, defaultLanguage.value) : null,
    targetStatus: page?.status ?? null,
    warning,
    siblings,
    position: siblings.indexOf(item),
    childCount: subtree(m, item.id).length - 1,
  };
}

function findTarget(type: NavigationTargetType, id: string): { status: string } | null {
  const d = data.value;
  if (!d) return null;
  const list: { id: string; status: string }[] =
    type === "PLACE" ? d.places : type === "POI" ? d.pois : type === "ROUTE" ? d.routes : type === "GUIDE" ? d.guides : d.events;
  return list.find((r) => r.id === id) ?? null;
}

const rowName = (row: Row) => row.shown || row.kind;

// --- Adding -------------------------------------------------------------------------------------

/** The picker: a new link, or another target for an existing one. */
const picking = ref<{ replace: NavigationItem | null } | null>(null);
const pickerKinds = computed<PickerKind<NavigationTargetType>[]>(() =>
  KINDS.map((k) => ({ type: k.type, plural: k.plural, off: kindOff(k.type) })),
);
const pickerCandidates = computed(() => {
  const d = data.value;
  const c = ctx.value;
  const out = {} as Record<NavigationTargetType, Pickable[]>;
  for (const k of KINDS) {
    const list: { id: string; status: Pickable["status"] }[] = !d ? [] : k.type === "PLACE" ? d.places : k.type === "POI" ? d.pois
      : k.type === "ROUTE" ? d.routes : k.type === "GUIDE" ? d.guides : d.events;
    out[k.type] = list.map((r) => ({
      id: r.id,
      status: r.status,
      title: c ? titleOf({ ...c, language: defaultLanguage.value }, { type: k.type, id: r.id }) : r.id,
    }));
  }
  return out;
});

async function pick(type: NavigationTargetType, resource: Pickable) {
  const replace = picking.value?.replace ?? null;
  picking.value = null;
  if (replace) {
    const m = menu.value!;
    await write(
      () => updateNavigationItem(projectId.value, m.id, replace, {
        itemType: "RESOURCE",
        targetResourceType: type,
        targetResourceId: resource.id,
        parentItemId: replace.parentItemId,
      }),
      `Now opens ${resource.title}.`,
      "The item was not changed",
    );
    return;
  }
  const m = await ensureMenu();
  if (!m) return;
  const ok = await write(
    () => addNavigationItem(projectId.value, m.id, { itemType: "RESOURCE", targetResourceType: type, targetResourceId: resource.id }),
    `Added ${resource.title} at the end of the ${context.value === "PRIMARY" ? "main menu" : "footer links"}.`,
    "The item was not added",
  );
  if (ok) await focusRow(menu.value?.items.at(-1)?.id);
}

// --- Moving -------------------------------------------------------------------------------------

/** Puts the item at `position` among its siblings; the whole menu's order goes in one request. */
async function moveTo(row: Row, position: number) {
  const m = menu.value!;
  if (position < 0 || position >= row.siblings.length || position === row.position) return;
  // Build the new tree order: the item's subtree travels with it.
  const siblingIds = row.siblings.map((s) => s.id).filter((id) => id !== row.item.id);
  siblingIds.splice(position, 0, row.item.id);
  const order: string[] = [];
  const visit = (parent: string | null) => {
    const kids = m.items.filter((i) => i.parentItemId === parent).map((i) => i.id);
    const ordered = parent === row.item.parentItemId ? siblingIds : kids;
    for (const id of ordered) {
      order.push(id);
      visit(id);
    }
  };
  visit(null);
  const ok = await write(
    () => reorderNavigation(projectId.value, m.id, order),
    `Moved ${rowName(row)} to position ${position + 1} of ${row.siblings.length}.`,
    "The order was not saved",
  );
  if (ok) await focusRow(row.item.id, "move");
}

/** Makes the item a child of the item above it among its siblings (main menu only). */
async function indent(row: Row) {
  const above = row.siblings[row.position - 1];
  if (!above) return;
  await reparent(row, above.id, `${rowName(row)} is now under ${rows.value.find((r) => r.item.id === above.id)?.shown ?? "the item above"}.`);
}

/** Makes the item a sibling of its parent, placed after it. */
async function outdent(row: Row) {
  const parent = menu.value!.items.find((i) => i.id === row.item.parentItemId);
  if (!parent) return;
  const ok = await reparent(row, parent.parentItemId, `${rowName(row)} moved out one level.`);
  if (!ok) return;
  // The backend puts it last among its new siblings; bring it right after its former parent.
  const moved = rows.value.find((r) => r.item.id === row.item.id);
  const after = moved?.siblings.findIndex((s) => s.id === parent.id) ?? -1;
  if (moved && after >= 0 && after + 1 !== moved.position) await moveTo(moved, after + 1);
}

async function reparent(row: Row, parentItemId: string | null, success: string): Promise<boolean> {
  const m = menu.value!;
  const input: NavigationItemInput = {
    itemType: row.item.itemType,
    targetResourceType: row.item.targetResourceType,
    targetResourceId: row.item.targetResourceId,
    targetPageId: row.item.targetPageId,
    parentItemId,
  };
  const ok = await write(() => updateNavigationItem(projectId.value, m.id, row.item, input), success, "The item was not moved");
  if (ok) await focusRow(row.item.id, "level");
  return ok;
}

// Drag and drop among siblings, in addition to the buttons.
const dragging = ref<string | null>(null);
function dragStart(row: Row, event: DragEvent) {
  dragging.value = row.item.id;
  event.dataTransfer?.setData("text/plain", row.item.id);
}
function drop(row: Row) {
  const source = rows.value.find((r) => r.item.id === dragging.value);
  dragging.value = null;
  if (source && source.item.parentItemId === row.item.parentItemId) void moveTo(source, row.position);
}

// --- Labels and removal -------------------------------------------------------------------------

/** The row whose labels are open, and the labels as typed. */
const editing = ref<string | null>(null);
const drafts = reactive<Record<string, string>>({});

function openLabels(row: Row) {
  if (editing.value === row.item.id) {
    editing.value = null;
    return;
  }
  editing.value = row.item.id;
  for (const l of languages.value) drafts[l.languageCode] = row.item.labels[l.languageCode] ?? "";
}

async function saveLabels(row: Row) {
  const m = menu.value!;
  for (const l of languages.value) {
    const code = l.languageCode;
    const before = row.item.labels[code] ?? "";
    if ((drafts[code] ?? "").trim() === before.trim()) continue;
    const current = menu.value?.items.find((i) => i.id === row.item.id) ?? row.item;
    const ok = await write(
      () => saveNavigationLabel(projectId.value, m.id, current, code, drafts[code] ?? ""),
      `Saved the ${l.displayName} label.`,
      `The ${l.displayName} label was not saved`,
    );
    if (!ok) return;
  }
  editing.value = null;
  showToast("Labels saved", "Visitors see them on their next refresh.");
  await focusRow(row.item.id, "labels");
}

async function remove(row: Row) {
  if (row.childCount) {
    const yes = await askConfirm({
      title: `Remove ${rowName(row)}?`,
      body: `The ${row.childCount} item${row.childCount === 1 ? "" : "s"} under it go too. Visitors stop seeing them on their next refresh.`,
      confirmLabel: "Remove",
      danger: true,
    });
    if (!yes) return;
  }
  const m = menu.value!;
  await write(() => removeNavigationItem(projectId.value, m.id, row.item), `Removed ${rowName(row)}.`, "The item was not removed");
}

/** Keeps the keyboard where the author was after the list redraws. */
async function focusRow(id: string | undefined, part: "move" | "level" | "labels" | "row" = "row") {
  if (!id) return;
  await nextTick();
  const el =
    (part === "move" && document.getElementById(`nav-up-${id}`)) ||
    (part === "level" && document.getElementById(`nav-in-${id}`)) ||
    (part === "labels" && document.getElementById(`nav-labels-${id}`)) ||
    document.getElementById(`nav-row-${id}`);
  (el as HTMLElement | null)?.focus();
}

// --- Preview ------------------------------------------------------------------------------------

/*
 * "Preview in app", as in the content editors (D-056, D-123): a button in the head opens the pop-up card, which draws
 * the whole visitor app with the menus as they stand, on the surface chosen in the card.
 */
const previewOpen = ref(false);
const surface = ref<Surface>("MOBILE");
const PREVIEW_SURFACES = ["MOBILE", "WEB", "KIOSK"] as const;
const primary = computed(() => (ctx.value ? previewMenu(menus.value.find((m) => m.context === "PRIMARY"), ctx.value) : []));
const footer = computed(() => (ctx.value ? previewMenu(menus.value.find((m) => m.context === "FOOTER"), ctx.value) : []));
const activeLanguage = computed(() => languages.value.find((l) => l.languageCode === language.value) ?? null);
</script>

<template>
  <main class="relative min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-6 md:px-7">
    <PageHead :title="section.title" :subtitle="section.subtitle">
      <template #actions>
        <!-- As in the content editors (D-112): the pop-up opens below the button. -->
        <Button v-if="data" variant="outline" aria-haspopup="dialog" :aria-expanded="previewOpen" @click="previewOpen = true">
          <span aria-hidden="true">⧉</span> Preview in app
        </Button>
      </template>
    </PageHead>

    <div v-if="loading && !data" class="animate-skeleton" role="status" aria-busy="true" aria-label="Loading the menus">
      <div class="h-[16.25rem] rounded-lg border bg-card"></div>
    </div>

    <div v-else-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">
        {{ loadError.platformUnavailable ? "The UNICHE platform is not reachable" : "The menus could not be loaded" }}
      </strong>
      <p class="mt-1 text-sm text-gray-700">{{ loadError.message }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <section v-else-if="data" class="min-w-0 overflow-hidden rounded-lg border bg-card" aria-labelledby="menus-heading">
      <h2 id="menus-heading" class="sr-only">Menus</h2>
      <!-- Each menu as a tab with what it holds, as in the prototype. -->
      <div role="tablist" aria-label="Menus" class="flex border-b bg-muted/40">
        <button
          v-for="c in (['PRIMARY', 'FOOTER'] as const)"
          :id="`tab-${c}`"
          :key="c"
          type="button"
          role="tab"
          :aria-selected="context === c"
          :aria-controls="`panel-${c}`"
          class="-mb-px min-w-[11rem] border-b-2 px-5 py-3 text-left"
          :class="context === c ? 'border-primary bg-card' : 'border-transparent hover:bg-card/60'"
          @click="context = c; editing = null"
        >
          <span class="block text-sm font-bold" :class="context === c ? 'text-primary' : 'text-foreground'">
            {{ c === "PRIMARY" ? "Main menu" : "Footer links" }}
          </span>
          <span class="block text-xs text-muted-foreground">
            {{ c === "PRIMARY" ? `${count(c)} ${count(c) === 1 ? "item" : "items"} · every surface` : `${count(c)} ${count(c) === 1 ? "link" : "links"} · one level` }}
          </span>
        </button>
      </div>

      <div :id="`panel-${context}`" role="tabpanel" :aria-labelledby="`tab-${context}`" class="px-5 py-4">
        <p class="mb-3.5 text-xs text-muted-foreground">
          {{
            context === "PRIMARY"
              ? "Items run top to bottom; indent an item to put it under the one above, in a submenu. The Template draws the menu as a header menu, a bottom bar, a burger or kiosk tiles."
              : "Small links at the bottom of every screen, such as About or Contact."
          }}
          Changes reach visitors on their next refresh.
        </p>

        <p v-if="!rows.length" class="mb-3.5 rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {{ context === "PRIMARY" ? "The main menu is empty: until it has items, the visitor app shows a default menu of the content kinds." : "No footer links yet." }}
        </p>

        <ol v-else class="mb-3.5 flex flex-col gap-2" :aria-label="context === 'PRIMARY' ? 'Main menu items' : 'Footer links'">
          <li
            v-for="row in rows"
            :id="`nav-row-${row.item.id}`"
            :key="row.item.id"
            tabindex="-1"
            class="rounded-lg border bg-card transition-shadow hover:shadow-[0_1px_4px_rgba(0,0,0,0.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            :style="{ marginLeft: `${row.item.depth * 1.75}rem` }"
            :class="{ 'opacity-60': dragging === row.item.id, 'border-[#e8c48a]': row.warning }"
            draggable="true"
            @dragstart="dragStart(row, $event)"
            @dragover.prevent
            @drop.prevent="drop(row)"
            @dragend="dragging = null"
          >
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 pl-2 pr-2.5">
              <GripVertical class="h-4 w-4 flex-none cursor-grab text-gray-400" aria-hidden="true" />
              <div class="flex min-w-0 flex-1 basis-72 flex-wrap items-center gap-x-2 gap-y-1">
                <span class="sr-only">{{ row.item.depth ? `Level ${row.item.depth + 1}, ` : "" }}</span>
                <strong class="text-sm" :class="row.shown ? 'text-foreground' : 'text-[#855400]'">{{ row.shown || "No label" }}</strong>
                <template v-if="row.item.itemType !== 'GROUP'">
                  <ArrowRight class="h-3.5 w-3.5 flex-none text-gray-400" aria-hidden="true" />
                  <span class="sr-only">opens</span>
                  <span class="max-w-full truncate rounded-full border bg-muted px-2.5 py-0.5 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700">
                    {{ row.kind }}<template v-if="row.targetTitle"> · {{ row.targetTitle }}</template>
                  </span>
                </template>
                <span v-else class="rounded-full border bg-muted px-2.5 py-0.5 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700">
                  Heading<template v-if="row.childCount"> · {{ row.childCount }} under it</template>
                </span>
                <StatusChip v-if="row.targetStatus && row.targetStatus !== 'ACTIVE'" :status="row.targetStatus" />
                <span v-if="!row.own && row.targetTitle && !row.warning" class="text-xs text-muted-foreground">uses the title in {{ languageName(language) }}</span>
                <span v-if="row.warning" class="basis-full text-xs font-semibold text-[#855400] sm:basis-auto">⚠ {{ row.warning }}</span>
              </div>
              <div class="flex flex-none items-center gap-0.5">
                <button
                  :id="`nav-labels-${row.item.id}`"
                  type="button"
                  class="mr-1.5 rounded px-1.5 py-1 text-2xs font-bold uppercase tracking-[0.06em] text-primary hover:bg-accent"
                  :aria-expanded="editing === row.item.id"
                  :aria-controls="`nav-labels-panel-${row.item.id}`"
                  @click="openLabels(row)"
                >
                  Labels
                </button>
                <template v-if="context === 'PRIMARY'">
                  <button
                    type="button"
                    class="icon-button"
                    :disabled="saving || connection.offline || !row.item.parentItemId"
                    :aria-label="`Move ${rowName(row)} out one level`"
                    title="Out one level"
                    @click="outdent(row)"
                  >
                    <IndentDecrease class="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    :id="`nav-in-${row.item.id}`"
                    type="button"
                    class="icon-button"
                    :disabled="saving || connection.offline || row.position === 0"
                    :aria-label="`Move ${rowName(row)} under the item above`"
                    title="Under the item above"
                    @click="indent(row)"
                  >
                    <IndentIncrease class="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </template>
                <button
                  :id="`nav-up-${row.item.id}`"
                  type="button"
                  class="icon-button"
                  :disabled="saving || connection.offline || row.position === 0"
                  :aria-label="`Move ${rowName(row)} up`"
                  title="Move up"
                  @click="moveTo(row, row.position - 1)"
                >
                  <ArrowUp class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="icon-button"
                  :disabled="saving || connection.offline || row.position === row.siblings.length - 1"
                  :aria-label="`Move ${rowName(row)} down`"
                  title="Move down"
                  @click="moveTo(row, row.position + 1)"
                >
                  <ArrowDown class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  v-if="row.item.itemType === 'RESOURCE'"
                  type="button"
                  class="icon-button"
                  :disabled="saving || connection.offline"
                  :aria-label="`Change what ${rowName(row)} opens`"
                  title="Change what it opens"
                  @click="picking = { replace: row.item }"
                >
                  <Pencil class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="icon-button hover:!text-destructive"
                  :disabled="saving || connection.offline"
                  :aria-label="`Remove ${rowName(row)}`"
                  title="Remove"
                  @click="remove(row)"
                >
                  <X class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div v-if="editing === row.item.id" :id="`nav-labels-panel-${row.item.id}`" class="border-t bg-muted/30 px-4 py-3">
              <div class="grid gap-2.5 sm:grid-cols-2">
                <div v-for="l in languages" :key="l.languageCode" class="flex flex-col gap-1">
                  <label :for="`nav-label-${row.item.id}-${l.languageCode}`" class="field-label">
                    {{ l.displayName }}{{ l.isDefault ? " · default" : "" }}
                  </label>
                  <input
                    :id="`nav-label-${row.item.id}-${l.languageCode}`"
                    v-model="drafts[l.languageCode]"
                    :lang="l.languageCode"
                    :dir="l.direction.toLowerCase()"
                    maxlength="255"
                    class="field-input"
                    :aria-describedby="`nav-label-note-${row.item.id}-${l.languageCode}`"
                  />
                  <span :id="`nav-label-note-${row.item.id}-${l.languageCode}`" class="text-xs text-muted-foreground">
                    <template v-if="row.item.itemType === 'GROUP' && l.isDefault">Required: a heading has no title to fall back on.</template>
                    <template v-else-if="row.item.itemType === 'GROUP'">Empty shows the {{ languageName(defaultLanguage) }} label.</template>
                    <template v-else-if="row.item.itemType === 'PAGE'">Empty uses the page's title.</template>
                    <template v-else>
                      Empty uses the title:
                      {{ ctx && itemTarget(row.item) ? titleOf({ ...ctx, language: l.languageCode }, itemTarget(row.item)!) : "" }}
                    </template>
                  </span>
                </div>
              </div>
              <div class="mt-3 flex gap-2">
                <Button size="sm" :disabled="saving || connection.offline" @click="saveLabels(row)">Save labels</Button>
                <Button size="sm" variant="outline" @click="editing = null">Cancel</Button>
              </div>
            </div>
          </li>
        </ol>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="add-item" :disabled="saving || connection.offline" @click="picking = { replace: null }">
            <Plus class="h-3.5 w-3.5" aria-hidden="true" />Link
          </button>
          <span class="ml-auto text-xs text-muted-foreground">
            Links open Places, Points of Interest, Routes, Guides and Events. Pages are added from their page's "In menus".
          </span>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">{{ announcement }}</p>
    </section>

    <!-- "Preview in app": the editors' pop-up card (D-056, D-123); Escape or a click outside closes it. -->
    <AppDialog v-if="previewOpen && data" title="Preview in app: menus" popover :popover-width="960" popover-tall @close="previewOpen = false">
      <section :aria-label="`Preview: ${SURFACES[surface].label}, ${activeLanguage?.displayName ?? 'no language'}`" class="flex h-full min-h-0 flex-col">
        <div class="z-10 flex flex-none items-center gap-2 border-b bg-white px-3.5 py-2.5">
          <span class="min-w-0 flex-1 truncate text-xs font-extrabold uppercase tracking-[0.1em] text-muted-foreground">In the app</span>
          <div class="flex flex-none overflow-hidden rounded-full border" role="group" aria-label="Surface">
            <button
              v-for="key in PREVIEW_SURFACES"
              :key="key"
              type="button"
              :aria-pressed="surface === key"
              class="min-h-7 px-3 text-xs font-extrabold uppercase tracking-[0.07em]"
              :class="surface === key ? 'bg-primary text-primary-foreground' : 'bg-white text-muted-foreground hover:text-primary'"
              @click="surface = key"
            >
              {{ SURFACES[key].label }}
            </button>
          </div>
          <button
            type="button"
            class="-mr-1 grid h-8 w-8 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary"
            aria-label="Close preview"
            @click="previewOpen = false"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div class="isolate flex min-h-0 flex-1 flex-col bg-muted p-3 sm:p-4">
          <DeviceFrame
            :surface="surface"
            :dir="activeLanguage?.direction === 'RTL' ? 'rtl' : 'ltr'"
            :lang="language ?? undefined"
            card
            class="rounded-2xl"
            :style="themeStyle(theme)"
          >
            <PreviewApp
              :data="data"
              :language="language"
              :default-language="defaultLanguage"
              :surface="surface"
              :app-name="project.name"
              :theme="theme"
              :menu="primary"
              :footer="footer"
            />
          </DeviceFrame>
        </div>
        <p class="flex-none border-t px-3.5 py-2 text-xs text-muted-foreground">
          The menus in {{ languageName(language) }}, drafts included{{
            surface === "MOBILE" ? `, as a ${theme.shell.mobileMenu === "BURGER" ? "burger menu" : "bottom bar"} (App settings)` : ""
          }}.
          <RouterLink :to="sectionLocation(projectId, 'preview')" class="font-semibold text-primary">Open the full preview</RouterLink>
        </p>
      </section>
    </AppDialog>

    <ResourcePickerDialog
      v-if="picking"
      :title="picking.replace ? 'Change what the item opens' : 'Add a link'"
      :kinds="pickerKinds"
      :candidates="pickerCandidates"
      :initial-kind="picking.replace?.targetResourceType ?? undefined"
      note="Pages are added from their page's In menus card."
      @pick="pick"
      @close="picking = null"
    />
  </main>
</template>

<style scoped>
.icon-button {
  display: inline-flex;
  height: 1.75rem;
  width: 1.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  color: hsl(var(--muted-foreground));
}
.icon-button:hover:not(:disabled) {
  background: hsl(var(--muted));
  color: hsl(var(--foreground));
}
.icon-button:disabled {
  opacity: 0.3;
}
.add-item {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border: 1px solid #e5e7eb;
  border-radius: 9999px;
  background: #f5f5f7;
  padding: 0.375rem 0.875rem;
  font-size: 0.625rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #374151;
}
.add-item:hover:not(:disabled) {
  border-color: hsl(var(--primary) / 0.4);
  color: hsl(var(--primary));
}
.add-item:disabled {
  opacity: 0.4;
}
</style>
