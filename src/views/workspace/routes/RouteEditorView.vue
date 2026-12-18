<script setup lang="ts">
import { computed, nextTick, reactive, ref } from "vue";
import AppDialog from "@/components/AppDialog.vue";
import RouteMap, { type RouteMapStop, type RoutePlaceMap } from "@/components/RouteMap.vue";
import EditorShell from "@/components/editor/EditorShell.vue";
import TranslationsPanel, { type TextFieldGroup, type TextFieldMeta } from "@/components/editor/TranslationsPanel.vue";
import MediaSlots, { type MediaSlot } from "@/components/media/MediaSlots.vue";
import TriggersCard from "@/components/editor/TriggersCard.vue";
import { listTargetTriggers, saveWithTriggers, triggerToForm, type Trigger, type TriggerForm } from "@/platform/triggers";
import StatusChip from "@/components/StatusChip.vue";
import { SLUG_PATTERN } from "@/lib/format";
import { listAssets, type Asset, type MediaBinding } from "@/platform/assets";
import { assignableCategories, listCategories, type Category } from "@/platform/categories";
import { listPois, poiTitle, type Poi } from "@/platform/pois";
import { listPlaces, placeTitle, type Place } from "@/platform/places";
import { listMaps, type GeoMap } from "@/platform/maps";
import {
  changeRouteStatus,
  fetchRoute,
  fetchRouteReferences,
  ROUTE_DIFFICULTIES,
  ROUTE_MODES,
  ROUTE_TYPES,
  ROUTE_TYPE_HINTS,
  routeDifficultyLabel,
  routeFromResponse,
  routeTitle,
  routeModeLabel,
  routeTypeLabel,
  routeWorkingCopyPayload,
  updateRoute,
  type Route,
  type RouteDifficulty,
  type RouteMode,
  type RouteStop,
  type RouteStopTranslation,
  type RouteTranslation,
  type RouteType,
  type UpdateRouteInput,
} from "@/platform/routes";
import { useCurrentProject } from "@/workspace/currentProject";
import {
  blankTexts,
  describeTranslationPath,
  ensureTextRows,
  isWholeNumber,
  numberText,
  optionalNumber,
  optionalText,
  textsForApi,
  textsFrom,
  type Texts,
} from "@/workspace/formFields";
import type { ResourceReference } from "@/platform/references";
import { referenceLink } from "@/workspace/referenceLinks";
import { heroBlock, mediaBlocks, previewLanguages, routeBlock, routeFacts, textBlocks, textIn, type PreviewBlock, type PreviewModel } from "@/workspace/preview";
import { ROUTE_TEXT_FIELDS } from "@/platform/routes";
import { filledFields, translationStatus } from "@/workspace/translationStatus";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import { useResourceEditor } from "@/workspace/useResourceEditor";

const props = defineProps<{ routeId: string }>();
const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);
const languageCodes = () => languages.value.map((l) => l.languageCode);

type RouteTextKey = keyof RouteTranslation;
type StopTextKey = keyof RouteStopTranslation;
const ROUTE_TEXT_KEYS: RouteTextKey[] = ["title", "summary", "description", "instructions"];
const STOP_TEXT_KEYS: StopTextKey[] = ["titleOverride", "description", "navigationInstructions", "narrative"];

const TEXT_META: Record<RouteTextKey, TextFieldMeta> = {
  title: { label: "Title", multiline: false },
  summary: { label: "Summary", multiline: true, helper: "Short text shown in lists: what the visitor will see and for how long." },
  description: { label: "Description", multiline: true },
  instructions: { label: "Instructions", multiline: true, helper: "Where it starts and what to bring." },
};
const GROUPS: TextFieldGroup[] = [
  { id: "main", label: null, keys: ["title", "summary", "description"] },
  { id: "secondary", label: "More texts", keys: ["instructions"], open: true },
];
// The mockup's media slot of a Route.
const MEDIA_SLOTS: MediaSlot[] = [{ usage: "HERO_IMAGE", label: "Primary image", accept: ["IMAGE"] }];

const FIELD_NAMES: Record<string, string> = {
  slug: "Slug",
  type: "Setting",
  mode: "Mode",
  categoryId: "Category",
  estimatedDurationMinutes: "Route total",
  distanceMeters: "Distance",
  internalName: "Internal name",
  stops: "Stops",
};

// All points of interest: stop titles, statuses, coordinates, and the "Add stop" choice.
const pois = ref<Poi[]>([]);
const poiById = computed(() => new Map(pois.value.map((p) => [p.id, p])));
// The media library, for the slot's name and preview.
const assets = ref<Asset[]>([]);
const categories = ref<Category[]>([]);
// Places and geographic Maps, to draw the Route on the Map of its stops' Place.
const places = ref<Place[]>([]);
const geoMaps = ref<GeoMap[]>([]);

interface StopForm {
  /** Stable list key, also for stops that are not saved yet. */
  key: string;
  id: string | null;
  poiId: string;
  translations: Record<string, Texts<StopTextKey>>;
}

let keyCounter = 0;
const form = reactive({
  slug: "",
  type: "INDOOR" as RouteType,
  difficulty: null as RouteDifficulty | null,
  mode: null as RouteMode | null,
  categoryId: "",
  loop: false,
  estimatedDurationMinutes: "",
  /** In kilometres as typed, a dot or a comma for decimals; saved as whole metres (D-096). */
  distanceKm: "",
  internalName: "",
  featured: false,
  translations: {} as Record<string, Texts<RouteTextKey>>,
  stops: [] as StopForm[],
  media: [] as MediaBinding[],
  triggers: [] as TriggerForm[],
});
// The triggers as last loaded or saved; the form is reset from them with the Route.
const savedTriggers = ref<Trigger[]>([]);

function toStopForm(stop: RouteStop): StopForm {
  return {
    key: stop.id ?? `new-${++keyCounter}`,
    id: stop.id,
    poiId: stop.poiId,
    translations: Object.fromEntries(Object.entries(stop.translations).map(([code, t]) => [code, textsFrom(STOP_TEXT_KEYS, t)])),
  };
}

/** Kilometres as typed: digits, then optionally a dot or comma and up to three decimals. */
const KM_PATTERN = /^\d{1,4}([.,]\d{1,3})?$/;
/** Typed kilometres to the whole metres the API keeps; null when empty or not a number. */
function kmToMeters(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!t || !/^\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t) * 1000);
}
/** Saved metres as kilometres for the field, without trailing zeros (21100 → "21.1", 2400 → "2.4"). */
function metersToKm(meters: number | null): string {
  return meters === null ? "" : String(Number((meters / 1000).toFixed(3)));
}

/** The editable state from the form, for a DRAFT save and a working copy alike. */
function input(): Omit<UpdateRouteInput, "version"> {
  return {
    slug: form.slug,
    type: form.type,
    // Indoors there is no travel mode, difficulty or distance to keep (D-109).
    difficulty: form.type === "INDOOR" ? null : form.difficulty,
    mode: form.type === "INDOOR" ? null : form.mode,
    categoryId: form.categoryId || null,
    loop: form.loop,
    estimatedDurationMinutes: optionalNumber(form.estimatedDurationMinutes),
    distanceMeters: form.type === "INDOOR" ? null : kmToMeters(form.distanceKm),
    internalName: optionalText(form.internalName),
    featured: form.featured,
    translations: textsForApi(ROUTE_TEXT_KEYS, languageCodes(), form.translations),
    stops: form.stops.map((s, i) => ({
      id: s.id,
      poiId: s.poiId,
      position: i,
      translations: textsForApi(STOP_TEXT_KEYS, languageCodes(), s.translations),
    })),
    media: form.media.map((m) => ({ ...m })),
  };
}

const editor = useResourceEditor<Route>({
  kind: "route",
  source: () => props.routeId,
  languages,
  defaultLanguage,
  async load() {
    const [route, allPois, library, allCategories, triggers, allPlaces, allMaps] = await Promise.all([
      fetchRoute(projectId.value, props.routeId),
      listPois(projectId.value),
      listAssets(projectId.value),
      listCategories(projectId.value),
      listTargetTriggers(projectId.value, "ROUTE", props.routeId),
      // The map is a picture of the stops: without Places or Maps the editor still works.
      listPlaces(projectId.value).catch(() => [] as Place[]),
      listMaps(projectId.value).catch(() => [] as GeoMap[]),
    ]);
    places.value = allPlaces;
    geoMaps.value = allMaps;
    savedTriggers.value = triggers;
    liveStopIds.value = route.stops.flatMap((s) => (s.id ? [s.id] : []));
    pois.value = allPois;
    assets.value = library;
    categories.value = allCategories;
    return route;
  },
  async save(route, version) {
    // Triggers are rows of their own and do not move the Route's version: saved first, put back when it is refused.
    const { saved, triggers } = await saveWithTriggers(projectId.value, "ROUTE", route.id, form.triggers, () =>
      updateRoute(projectId.value, route.id, { version, ...input() }),
    );
    savedTriggers.value = triggers;
    return saved;
  },
  workingCopy: {
    kind: "routes",
    projectId: () => projectId.value,
    payload: () => routeWorkingCopyPayload(input()),
    // Triggers are not in the working copy (backend D-026): "Save draft" saves them live around it.
    async around(route, save) {
      const { saved, triggers } = await saveWithTriggers(projectId.value, "ROUTE", route.id, form.triggers, save);
      savedTriggers.value = triggers;
      return saved;
    },
    fromResponse: routeFromResponse,
  },
  changeStatus: (route, target, version) => changeRouteStatus(projectId.value, route.id, target, version),
  loadReferences: (route) => fetchRouteReferences(projectId.value, route.id),
  resetForm(route) {
    form.slug = route.slug;
    form.type = route.type;
    form.difficulty = route.difficulty;
    form.mode = route.mode;
    form.categoryId = route.categoryId ?? "";
    form.loop = route.loop;
    form.estimatedDurationMinutes = numberText(route.estimatedDurationMinutes);
    form.distanceKm = metersToKm(route.distanceMeters);
    form.internalName = route.internalName ?? "";
    form.featured = route.featured;
    form.translations = Object.fromEntries(Object.entries(route.translations).map(([code, t]) => [code, textsFrom(ROUTE_TEXT_KEYS, t)]));
    form.stops = route.stops.map(toStopForm);
    form.media = route.media.map((m) => ({ ...m }));
    form.triggers = savedTriggers.value.map(triggerToForm);
  },
  ensureLanguageRows() {
    ensureTextRows(ROUTE_TEXT_KEYS, languageCodes(), form.translations);
    for (const stop of form.stops) ensureTextRows(STOP_TEXT_KEYS, languageCodes(), stop.translations);
  },
  formState: () => form,
  validate() {
    const found: Record<string, string> = {};
    if (!SLUG_PATTERN.test(form.slug)) found.slug = "Use lowercase Latin letters, digits, and single hyphens.";
    const minutes = form.estimatedDurationMinutes.trim();
    if (minutes && !isWholeNumber(minutes, 1, 10080)) found.estimatedDurationMinutes = "A whole number of minutes between 1 and 10080.";
    const distance = form.type === "INDOOR" ? "" : form.distanceKm.trim();
    const meters = kmToMeters(distance) ?? 0;
    if (distance && !KM_PATTERN.test(distance)) found.distanceMeters = "Kilometres, such as 2.4 or 2,4, with at most three decimals.";
    else if (distance && (meters < 1 || meters > 1_000_000)) found.distanceMeters = "Between 0.001 and 1000 km.";
    return found;
  },
  describePath(path) {
    const stop = /^stops\[(\d+)\]/.exec(path);
    if (stop) return `Stop ${Number(stop[1]) + 1}`;
    if (/^media\[/.test(path)) return "Media";
    if (/^triggers\[/.test(path)) return "How visitors reach it";
    return describeTranslationPath(path, languages.value, TEXT_META) ?? FIELD_NAMES[path] ?? path;
  },
});

// A trigger that opens this route links to its own "How visitors reach it" card.
const toReference = (r: ResourceReference) => referenceLink(projectId.value, r, { resourceType: "ROUTE", resourceId: props.routeId });

const heading = computed(() => (editor.resource ? routeTitle(editor.resource, defaultLanguage.value) : "Route"));
const subtitle = computed(() => (editor.resource ? `${routeTypeLabel(editor.resource.type)} route` : ""));
const activeLanguageInfo = computed(() => editor.activeLanguageInfo);


// Stops -----------------------------------------------------------------------------------------------

const openStopTexts = reactive<Record<string, boolean>>({});

function stopTitle(stop: StopForm): string {
  const override = editor.activeLanguage ? stop.translations[editor.activeLanguage]?.titleOverride.trim() : "";
  if (override) return override;
  const poi = poiById.value.get(stop.poiId);
  return poi ? poiTitle(poi, defaultLanguage.value) : "Unavailable point of interest";
}

// The Route as visitors would open it, from the live form (`12` §3, DECISIONS.md D-014).
const preview = computed<PreviewModel | null>(() => {
  if (!editor.resource) return null;
  const { language, fallbackName, codes } = previewLanguages(languages.value, editor.activeLanguage, defaultLanguage.value);
  const stopText = (stop: StopForm) => {
    const own = editor.activeLanguage ? stop.translations[editor.activeLanguage]?.description?.trim() : "";
    return own || undefined;
  };
  const blocks: PreviewBlock[] = [
    ...heroBlock(form.media, assets.value, codes),
    routeFacts({ type: form.type, distanceMeters: kmToMeters(form.distanceKm), durationMinutes: Number(form.estimatedDurationMinutes.trim()) || null,
      difficulty: form.difficulty, mode: form.mode, loop: form.loop, stops: form.stops.length }, editor.activeLanguage),
    ...textBlocks(form.translations, [{ key: "summary", label: "Summary" }], codes),
    routeBlock(
      form.stops.map((stop) => ({ title: stopTitle(stop), note: stopText(stop), poi: poiById.value.get(stop.poiId), navigable: poiById.value.has(stop.poiId) })),
      assets.value,
      codes,
      form.loop,
      form.type === "INDOOR",
    ),
    ...textBlocks(form.translations, [
      { key: "description", label: "Description" },
      { key: "instructions", label: "Instructions", heading: "Before you start" },
    ], codes),
    ...mediaBlocks(form.media, assets.value, codes),
  ];
  return { kindLabel: "Route", routeId: props.routeId, target: { type: "ROUTE", id: props.routeId }, language, fallbackName, title: textIn(form.translations, "title", codes), blocks };
});

function stopError(index: number): string | undefined {
  const prefix = `stops[${index}]`;
  const messages = Object.entries(editor.errors).filter(([p]) => p.startsWith(prefix)).map(([, m]) => m);
  return messages.length ? messages.join(" ") : undefined;
}

/**
 * Stop order (`12` §3 Route, `14` lines 179-181): drag and drop by the handle, with Move up / Move down and a
 * position choice as the keyboard ways. Every move is announced. Stops are part of the form, so the order is saved
 * with the Route.
 */
const stopAnnouncement = ref("");

/** Focuses the moved row's button; at the end of the list that one is disabled, so its counterpart takes focus. */
function focusMoved(id: string) {
  const button = document.getElementById(id) as HTMLButtonElement | null;
  const other = id.endsWith("-up") ? document.getElementById(id.replace(/-up$/, "-down")) : id.endsWith("-down") ? document.getElementById(id.replace(/-down$/, "-up")) : null;
  (button && !button.disabled ? button : other ?? button)?.focus();
}

function moveStopTo(index: number, target: number, focusId?: (key: string) => string) {
  if (target < 0 || target >= form.stops.length || target === index) return;
  const [stop] = form.stops.splice(index, 1);
  form.stops.splice(target, 0, stop);
  stopAnnouncement.value = `Moved ${stopTitle(stop)} to position ${target + 1} of ${form.stops.length}.`;
  if (focusId) void nextTick(() => focusMoved(focusId(stop.key)));
}

/** Moves a stop and keeps keyboard focus on the same button, so repeated presses keep moving it. */
function moveStop(index: number, delta: number) {
  moveStopTo(index, index + delta, (key) => `stop-move-${key}-${delta < 0 ? "up" : "down"}`);
}

function setStopPosition(index: number, event: Event) {
  moveStopTo(index, Number((event.target as HTMLSelectElement).value) - 1, (key) => `stop-position-${key}`);
}

const draggingStop = ref<string | null>(null);
const stopDropTarget = ref<{ key: string; after: boolean } | null>(null);

function stopDragStart(key: string, event: DragEvent) {
  draggingStop.value = key;
  event.dataTransfer?.setData("text/plain", key);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
}

function stopDragOver(key: string, event: DragEvent) {
  if (!draggingStop.value || draggingStop.value === key) return;
  event.preventDefault();
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  stopDropTarget.value = { key, after: event.clientY > box.top + box.height / 2 };
}

function stopDrop() {
  const from = form.stops.findIndex((s) => s.key === draggingStop.value);
  const drop = stopDropTarget.value;
  stopDragEnd();
  if (from < 0 || !drop) return;
  let target = form.stops.findIndex((s) => s.key === drop.key) + (drop.after ? 1 : 0);
  if (from < target) target--;
  moveStopTo(from, target);
}

function stopDragEnd() {
  draggingStop.value = null;
  stopDropTarget.value = null;
}

/** The live order of the saved stops: on an ACTIVE Route a stop's link is its position (`11` line 292). */
const liveStopIds = ref<string[]>([]);
const stopLinksChange = computed(() => {
  if (editor.resource?.status !== "ACTIVE") return false;
  // A stop added at the end or the last one removed moves no other stop's link.
  return form.stops.some((s, i) => s.id !== (liveStopIds.value[i] ?? null));
});

/** A stop whose point of interest visitors cannot see (`DANGLING_REFERENCE` on an ACTIVE Route). */
function stopPoiWarning(stop: StopForm): string | null {
  const poi = poiById.value.get(stop.poiId);
  if (!poi) return "The point of interest is no longer available. Remove the stop or bind another one.";
  if (poi.status === "ACTIVE") return null;
  return poi.status === "ARCHIVED"
    ? "The point of interest is archived: visitors don't see this stop. Remove the stop or restore it."
    : "The point of interest is a draft: visitors don't see this stop until it is activated.";
}

function removeStop(index: number) {
  form.stops.splice(index, 1);
}

const categoryChoices = computed(() => assignableCategories(categories.value, "ROUTE", defaultLanguage.value));
const categoryMissing = computed(() => !!form.categoryId && !categoryChoices.value.some((o) => o.id === form.categoryId));
const hasActiveStop = computed(() => form.stops.some((s) => poiById.value.get(s.poiId)?.status === "ACTIVE"));

/** Where a new geo-proximity area starts: the first stop's point of interest, when it has a position. */
const firstStopPosition = computed(() => {
  const poi = form.stops.length ? poiById.value.get(form.stops[0].poiId) : undefined;
  return poi && poi.latitude !== null && poi.longitude !== null
    ? { latitude: String(poi.latitude), longitude: String(poi.longitude) }
    : null;
});

const mapStops = computed<RouteMapStop[]>(() =>
  form.stops.map((s, i) => {
    const poi = poiById.value.get(s.poiId);
    return { number: i + 1, title: stopTitle(s), lat: poi?.latitude ?? null, lng: poi?.longitude ?? null };
  }),
);

/**
 * The Map the Route is drawn on: of the Places that hold its stops, or hold those Places, the one with a geographic
 * Map that covers the most stops; on a tie, the closest Place to the stops. ACTIVE Maps go before DRAFT ones.
 */
const placeMap = computed<RoutePlaceMap | null>(() => {
  const placeById = new Map(places.value.map((p) => [p.id, p]));
  const mapOfPlace = new Map<string, GeoMap>();
  for (const m of geoMaps.value) {
    if (!m.placeId || m.status === "ARCHIVED") continue;
    const current = mapOfPlace.get(m.placeId);
    if (!current || (current.status !== "ACTIVE" && m.status === "ACTIVE")) mapOfPlace.set(m.placeId, m);
  }
  const score = new Map<string, { stops: number; depth: number }>();
  for (const stop of form.stops) {
    let placeId = poiById.value.get(stop.poiId)?.placeId ?? null;
    const seen = new Set<string>();
    for (let depth = 0; placeId && !seen.has(placeId); depth++) {
      seen.add(placeId);
      if (mapOfPlace.has(placeId)) {
        const s = score.get(placeId) ?? { stops: 0, depth: 0 };
        score.set(placeId, { stops: s.stops + 1, depth: s.depth + depth });
      }
      placeId = placeById.get(placeId)?.parentPlaceId ?? null;
    }
  }
  const best = [...score.entries()].sort(([, a], [, b]) => b.stops - a.stops || a.depth / a.stops - b.depth / b.stops)[0];
  if (!best) return null;
  const m = mapOfPlace.get(best[0])!;
  const place = placeById.get(best[0]);
  const hasBounds = m.minLatitude !== null && m.minLongitude !== null && m.maxLatitude !== null && m.maxLongitude !== null;
  return {
    id: m.id,
    name: m.internalName,
    placeTitle: place ? placeTitle(place, defaultLanguage.value, defaultLanguage.value) : null,
    bounds: hasBounds
      ? [
          [m.minLatitude!, m.minLongitude!],
          [m.maxLatitude!, m.maxLongitude!],
        ]
      : null,
    view: { lat: m.initialLatitude, lng: m.initialLongitude, zoom: m.initialZoom },
  };
});

const picking = ref(false);
const pickQuery = ref("");
const pickable = computed(() => {
  const used = new Set(form.stops.map((s) => s.poiId));
  const q = pickQuery.value.trim().toLowerCase();
  return pois.value
    .filter((p) => p.status !== "ARCHIVED" && !used.has(p.id))
    .filter((p) => !q || poiTitle(p, defaultLanguage.value).toLowerCase().includes(q) || (p.code ?? "").toLowerCase().includes(q))
    .sort((a, b) => a.sortOrder - b.sortOrder);
});

function addStop(poi: Poi) {
  const stop: StopForm = {
    key: `new-${++keyCounter}`,
    id: null,
    poiId: poi.id,
    translations: Object.fromEntries(languageCodes().map((code) => [code, blankTexts(STOP_TEXT_KEYS)])),
  };
  form.stops.push(stop);
  picking.value = false;
  pickQuery.value = "";
}

function chipClass(selected: boolean) {
  return selected ? "border-primary bg-primary text-white" : "border-gray-200 bg-white text-gray-700 hover:border-primary";
}

// The Translations panel counts the fields the content list counts for its completion dots.
const translationRows = computed(() => translationStatus(languages.value, ROUTE_TEXT_FIELDS.length, (code) => filledFields(form.translations[code], ROUTE_TEXT_FIELDS)));
</script>

<template>
  <EditorShell
    tabbed
    :editor="editor"
    back-label="Routes"
    :back-to="{ name: 'routes', params: { projectId } }"
    :title="heading"
    :subtitle="subtitle"
    activation-hint="Activate it once it has a default-language title and an active stop."
    :reference-link="toReference"
    :pending="languagesLoading"
    :translations="translationRows"
    :preview="preview"
  >
    <TranslationsPanel
      v-model:active-language="editor.activeLanguage"
      :project-id="projectId"
      :languages="languages"
      :texts="form.translations"
      :groups="GROUPS"
      :meta="TEXT_META"
      :readonly="!editor.editable"
      :error-languages="editor.languagesWithErrors"
      :field-error="editor.fieldError"
      title-required-hint="Required in the default language before the route can be activated."
    />

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="border-b px-5 py-3.5">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Route metadata</h2>
      </div>
      <div class="flex flex-col gap-4 px-5 py-4">
        <!-- D-109: mode, difficulty and distance only for outdoor routes. -->
        <div class="flex flex-col gap-2" role="group" aria-labelledby="route-type-label">
          <span id="route-type-label" class="small-label">Setting</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="t in ROUTE_TYPES"
              :key="t"
              type="button"
              :disabled="!editor.editable"
              :aria-pressed="form.type === t"
              class="rounded-full border-[1.5px] px-3.5 py-1.5 text-xs font-bold disabled:cursor-default"
              :class="chipClass(form.type === t)"
              @click="form.type = t"
            >
              {{ routeTypeLabel(t) }}
            </button>
          </div>
          <span class="text-xs text-muted-foreground">{{ ROUTE_TYPE_HINTS[form.type] }}.</span>
        </div>
        <div v-if="form.type !== 'INDOOR'" class="flex flex-col gap-2" role="group" aria-labelledby="route-mode-label">
          <span id="route-mode-label" class="small-label">Mode</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="m in ROUTE_MODES"
              :key="m"
              type="button"
              :disabled="!editor.editable"
              :aria-pressed="form.mode === m"
              class="rounded-full border-[1.5px] px-3.5 py-1.5 text-xs font-bold disabled:cursor-default"
              :class="chipClass(form.mode === m)"
              @click="form.mode = form.mode === m ? null : m"
            >
              {{ routeModeLabel(m) }}
            </button>
          </div>
        </div>
        <div v-if="form.type !== 'INDOOR'" class="flex flex-col gap-2" role="group" aria-labelledby="route-difficulty-label">
          <span id="route-difficulty-label" class="small-label">Difficulty</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="d in ROUTE_DIFFICULTIES"
              :key="d"
              type="button"
              :disabled="!editor.editable"
              :aria-pressed="form.difficulty === d"
              class="rounded-full border-[1.5px] px-3.5 py-1.5 text-xs font-bold disabled:cursor-default"
              :class="chipClass(form.difficulty === d)"
              @click="form.difficulty = form.difficulty === d ? null : d"
            >
              {{ routeDifficultyLabel(d) }}
            </button>
          </div>
          <span class="text-xs text-muted-foreground">Click the selected difficulty again to leave it unset.</span>
        </div>
        <div class="flex flex-wrap items-end gap-4">
          <div class="flex flex-[0_0_9.375rem] flex-col gap-1.5">
            <label for="rt-minutes" class="small-label">Route total (min)</label>
            <input
              id="rt-minutes"
              v-model="form.estimatedDurationMinutes"
              :readonly="!editor.editable"
              inputmode="numeric"
              class="field-input"
              :aria-invalid="editor.fieldError('estimatedDurationMinutes') ? 'true' : undefined"
              :class="{ invalid: editor.fieldError('estimatedDurationMinutes') }"
            />
          </div>
          <div v-if="form.type !== 'INDOOR'" class="flex flex-[0_0_9.375rem] flex-col gap-1.5">
            <label for="rt-distance" class="small-label">Distance (km)</label>
            <input
              id="rt-distance"
              v-model="form.distanceKm"
              :readonly="!editor.editable"
              inputmode="decimal"
              placeholder="e.g. 2.4"
              class="field-input"
              :aria-invalid="editor.fieldError('distanceMeters') ? 'true' : undefined"
              :class="{ invalid: editor.fieldError('distanceMeters') }"
            />
          </div>
          <div class="flex min-w-[12.5rem] flex-1 flex-col gap-1.5">
            <label for="rt-category" class="small-label">Category</label>
            <select id="rt-category" v-model="form.categoryId" :disabled="!editor.editable" class="field-input" :aria-invalid="editor.fieldError('categoryId') ? 'true' : undefined" :aria-describedby="editor.fieldError('categoryId') ? 'err-RouteEditorView-3' : undefined" :class="{ invalid: editor.fieldError('categoryId') }">
              <option value="">Uncategorised</option>
              <option v-if="categoryMissing" :value="form.categoryId">(archived or unavailable category)</option>
              <option v-for="o in categoryChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
          </div>
        </div>
        <span v-if="editor.fieldError('categoryId')" id="err-RouteEditorView-3" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("categoryId") }}</span>
        <span v-if="editor.fieldError('estimatedDurationMinutes')" class="text-xs font-semibold text-destructive">
          ⚠ {{ editor.fieldError("estimatedDurationMinutes") }}
        </span>
        <span v-if="editor.fieldError('distanceMeters')" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("distanceMeters") }}</span>
        <label class="flex items-center gap-2.5 text-sm font-semibold">
          <input v-model="form.loop" type="checkbox" :disabled="!editor.editable" class="h-4 w-4 accent-primary" />
          Loop: the route ends where it started
        </label>
      </div>
    </section>

    <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="stops-heading" data-path="stops" tabindex="-1">
      <div class="flex items-center gap-2.5 border-b px-5 py-3.5">
        <h2 id="stops-heading" class="flex-1 text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Stops ({{ form.stops.length }})</h2>
      </div>
      <div class="border-b border-gray-100 px-5 py-4">
        <RouteMap :stops="mapStops" :loop="form.loop" :place-map="placeMap" :indoor="form.type === 'INDOOR'" :project-id="projectId" />
      </div>
      <p v-if="!hasActiveStop" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-destructive">
        ⚠ At least one stop must be an ACTIVE point of interest before the route can be activated.
      </p>
      <p v-if="form.stops.length < 2" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-[#855400]">
        ⚠ A route usually has at least two stops. It can still be activated with one.
      </p>
      <p v-if="stopLinksChange" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-[#855400]">
        ⚠ The stops are in a different order than visitors see now. A stop's link follows its position, so after you
        apply, links and QR codes that point to a stop number lead to another stop.
      </p>
      <p class="sr-only" aria-live="polite">{{ stopAnnouncement }}</p>
      <p v-if="editor.fieldError('stops')" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-destructive">
        ⚠ {{ editor.fieldError("stops") }}
      </p>
      <ol>
        <li
          v-for="(stop, index) in form.stops"
          :key="stop.key"
          class="border-b border-gray-100 px-5 py-3.5"
          :class="{
            'opacity-50': draggingStop === stop.key,
            'shadow-[inset_0_2px_0_#4c1d8b]': stopDropTarget?.key === stop.key && !stopDropTarget.after,
            'shadow-[inset_0_-2px_0_#4c1d8b]': stopDropTarget?.key === stop.key && stopDropTarget.after,
          }"
          @dragover="stopDragOver(stop.key, $event)"
          @dragleave="stopDropTarget?.key === stop.key && (stopDropTarget = null)"
          @drop.prevent="stopDrop"
        >
          <div class="flex flex-wrap items-center gap-2.5">
            <span
              v-if="editor.editable && form.stops.length > 1"
              class="cursor-grab select-none text-base leading-none text-gray-400 hover:text-gray-700 active:cursor-grabbing"
              draggable="true"
              aria-hidden="true"
              title="Drag to reorder"
              @dragstart="stopDragStart(stop.key, $event)"
              @dragend="stopDragEnd"
              >⠿</span
            >
            <span class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white" aria-hidden="true">
              {{ index + 1 }}
            </span>
            <RouterLink :to="{ name: 'poi-editor', params: { projectId, poiId: stop.poiId } }" class="min-w-[8.75rem] flex-1 text-sm font-bold">
              <span class="sr-only">Stop {{ index + 1 }}: </span>{{ stopTitle(stop) }}
            </RouterLink>
            <StatusChip
              v-if="poiById.get(stop.poiId) && poiById.get(stop.poiId)!.status !== 'ACTIVE'"
              :status="poiById.get(stop.poiId)!.status"
              :title="'The point of interest is ' + poiById.get(stop.poiId)!.status"
            />
            <template v-if="editor.editable">
              <label v-if="form.stops.length > 1" :for="`stop-position-${stop.key}`" class="text-2xs font-bold text-muted-foreground">Position</label>
              <select
                v-if="form.stops.length > 1"
                :id="`stop-position-${stop.key}`"
                :value="index + 1"
                :aria-label="`Position of stop ${index + 1}, ${stopTitle(stop)}`"
                class="field-input stop-position"
                @change="setStopPosition(index, $event)"
              >
                <option v-for="n in form.stops.length" :key="n" :value="n">{{ n }}</option>
              </select>
              <button
                :id="`stop-move-${stop.key}-up`"
                type="button"
                class="px-1 text-sm text-muted-foreground disabled:opacity-30"
                :disabled="index === 0"
                :aria-label="`Move stop ${index + 1} up`"
                @click="moveStop(index, -1)"
              >
                ↑
              </button>
              <button
                :id="`stop-move-${stop.key}-down`"
                type="button"
                class="px-1 text-sm text-muted-foreground disabled:opacity-30"
                :disabled="index === form.stops.length - 1"
                :aria-label="`Move stop ${index + 1} down`"
                @click="moveStop(index, 1)"
              >
                ↓
              </button>
              <button type="button" class="px-1 text-sm text-destructive" :aria-label="`Remove stop ${index + 1}`" @click="removeStop(index)">✕</button>
            </template>
          </div>
          <p v-if="stopPoiWarning(stop)" class="mt-1.5 pl-8 text-xs font-semibold text-[#855400]">⚠ {{ stopPoiWarning(stop) }}</p>
          <label
            v-if="activeLanguageInfo && stop.translations[activeLanguageInfo.languageCode]"
            :for="`stop-walk-${stop.key}`"
            class="small-label mt-2.5 block"
          >
            Walking instructions to this stop
            <span class="font-normal normal-case tracking-normal text-muted-foreground">· shown to visitors who cannot use the map</span>
          </label>
          <div v-if="activeLanguageInfo && stop.translations[activeLanguageInfo.languageCode]" class="mt-1 flex flex-wrap gap-2.5">
            <input
              :id="`stop-walk-${stop.key}`"
              v-model="stop.translations[activeLanguageInfo.languageCode].navigationInstructions"
              :readonly="!editor.editable"
              :lang="activeLanguageInfo.languageCode"
              :dir="activeLanguageInfo.direction.toLowerCase()"
              placeholder="Turn left after the fountain…"
              class="field-input stop-input w-auto min-w-[11.25rem] flex-1"
            />
            <button
              type="button"
              class="text-2xs font-bold uppercase tracking-[0.06em] text-primary"
              :aria-expanded="!!openStopTexts[stop.key]"
              @click="openStopTexts[stop.key] = !openStopTexts[stop.key]"
            >
              Stop texts {{ openStopTexts[stop.key] ? "▴" : "▾" }}
            </button>
          </div>
          <div
            v-if="openStopTexts[stop.key] && activeLanguageInfo && stop.translations[activeLanguageInfo.languageCode]"
            class="mt-3 flex flex-col gap-2.5 border-l-2 border-gray-100 pl-3"
          >
            <label class="small-label" :for="`stop-title-${stop.key}`">Title at this stop</label>
            <input
              :id="`stop-title-${stop.key}`"
              v-model="stop.translations[activeLanguageInfo.languageCode].titleOverride"
              :readonly="!editor.editable"
              :lang="activeLanguageInfo.languageCode"
              :dir="activeLanguageInfo.direction.toLowerCase()"
              placeholder="Leave empty to use the point of interest's title"
              class="field-input stop-input"
            />
            <label class="small-label" :for="`stop-desc-${stop.key}`">Description</label>
            <textarea
              :id="`stop-desc-${stop.key}`"
              v-model="stop.translations[activeLanguageInfo.languageCode].description"
              :readonly="!editor.editable"
              :lang="activeLanguageInfo.languageCode"
              :dir="activeLanguageInfo.direction.toLowerCase()"
              class="field-input stop-input min-h-16 resize-y"
            ></textarea>
            <label class="small-label" :for="`stop-narr-${stop.key}`">Narrative</label>
            <textarea
              :id="`stop-narr-${stop.key}`"
              v-model="stop.translations[activeLanguageInfo.languageCode].narrative"
              :readonly="!editor.editable"
              :lang="activeLanguageInfo.languageCode"
              :dir="activeLanguageInfo.direction.toLowerCase()"
              class="field-input stop-input min-h-16 resize-y"
            ></textarea>
            <span class="text-xs text-muted-foreground">
              Narration starts with the stop title, so a visitor listening only knows where they are, and stays under three
              minutes.
            </span>
          </div>
          <p v-if="stopError(index)" class="mt-2 text-xs font-semibold text-destructive">⚠ {{ stopError(index) }}</p>
        </li>
      </ol>
      <p v-if="!form.stops.length" class="px-5 py-4 text-sm text-muted-foreground">
        No stops yet. Add the points of interest in the order visitors meet them.
      </p>
      <div class="px-5 py-3.5">
        <button
          type="button"
          class="rounded-full border bg-muted px-4 py-2 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700 disabled:opacity-50"
          :disabled="!editor.editable"
          @click="picking = true"
        >
          Add stop
        </button>
      </div>
    </section>

    <MediaSlots
      :project-id="projectId"
      :slots="MEDIA_SLOTS"
      :media="form.media"
      :assets="assets"
      :languages="languages"
      :default-language="defaultLanguage"
      :readonly="!editor.editable"
      :field-error="editor.fieldError"
      @uploaded="assets.unshift($event)"
    />

    <TriggersCard
      :triggers="form.triggers"
      :readonly="!editor.editable"
      :field-error="editor.fieldError"
      :position="firstStopPosition"
      position-label="Use the first stop's position"
    />

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="border-b px-5 py-3.5">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Details</h2>
      </div>
      <div class="flex flex-col gap-3.5 px-5 py-4">
        <div class="flex flex-col gap-1.5">
          <label for="f-slug" class="small-label">Slug</label>
          <input
            id="f-slug"
            v-model="form.slug"
            :readonly="!editor.editable"
            spellcheck="false"
            class="field-input font-mono text-sm"
            :aria-invalid="editor.fieldError('slug') ? 'true' : undefined"
            :aria-describedby="editor.fieldError('slug') ? 'err-RouteEditorView-4' : undefined"
            :class="{ invalid: editor.fieldError('slug') }"
          />
          <span v-if="editor.fieldError('slug')" id="err-RouteEditorView-4" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("slug") }}</span>
          <span v-else class="text-xs text-muted-foreground">Used in URLs and QR targets. Changing it breaks printed QR codes.</span>
        </div>
        <label class="flex items-center gap-2.5 text-sm font-semibold">
          <input v-model="form.featured" type="checkbox" :disabled="!editor.editable" class="h-4 w-4 accent-primary" />
          Featured: highlighted in the visitor app's lists
        </label>
      </div>
    </section>

  </EditorShell>

  <AppDialog v-if="picking" title="Add a stop" @close="picking = false">
    <p class="mb-3 text-sm text-gray-700">
      Stops are ordered. At least one stop must be an active point of interest before the route can be activated.
    </p>
    <label for="stop-search" class="field-label mb-1.5 block">Search points of interest</label>
    <input
      id="stop-search"
      v-model="pickQuery"
      type="search"
      placeholder="Title or exhibit code"
      class="mb-3 w-full rounded-lg border-[1.5px] px-3 py-2 text-sm focus:border-primary focus:outline-none"
    />
    <ul v-if="pickable.length" class="max-h-[17.5rem] overflow-y-auto rounded-lg border">
      <li v-for="p in pickable" :key="p.id" class="border-b border-gray-100 last:border-b-0">
        <button type="button" class="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-gray-700 hover:bg-muted" @click="addStop(p)">
          <span class="flex-1">{{ poiTitle(p, defaultLanguage) }}</span>
          <span v-if="p.code" class="font-mono text-2xs text-muted-foreground">{{ p.code }}</span>
          <StatusChip :status="p.status" />
        </button>
      </li>
    </ul>
    <p v-else class="text-sm text-muted-foreground">
      {{ pois.length ? "No other point of interest matches. Each can be a stop once per route." : "The Project has no points of interest yet." }}
    </p>
    <template #actions>
      <button type="button" class="dialog-secondary" @click="picking = false">Cancel</button>
    </template>
  </AppDialog>
</template>

<style scoped>
/* Stop rows are denser than the main fields. */
.stop-position {
  width: auto;
  padding: 0.125rem 0.375rem;
  font-size: 0.75rem;
}
.stop-input {
  padding: 0.5rem 0.625rem;
  font-size: 0.875rem;
}
</style>
