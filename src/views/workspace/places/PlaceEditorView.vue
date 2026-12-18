<script setup lang="ts">
import { computed, reactive, ref, shallowRef, watch } from "vue";
import AreaFloorPlanEditor from "@/components/spatial/AreaFloorPlanEditor.vue";
import AssetPickerDialog from "@/components/media/AssetPickerDialog.vue";
import EditorShell from "@/components/editor/EditorShell.vue";
import TranslationsPanel, { type TextFieldGroup, type TextFieldMeta } from "@/components/editor/TranslationsPanel.vue";
import TriggersCard from "@/components/editor/TriggersCard.vue";
import MediaSlots, { type MediaSlot } from "@/components/media/MediaSlots.vue";
import { listTargetTriggers, saveWithTriggers, triggerToForm, type Trigger, type TriggerForm } from "@/platform/triggers";
import { SLUG_PATTERN } from "@/lib/format";
import {
  changePlaceStatus,
  fetchPlaceReferences,
  fetchPlace,
  listPlaces,
  PLACE_TEXT_FIELDS,
  placeFromResponse,
  placeTitle,
  placeWorkingCopyPayload,
  updatePlace,
  type Place,
  type PlaceTranslation,
  type UpdatePlaceInput,
  type PlaceSetting,
  type PlaceType,
} from "@/platform/places";
import { useCurrentProject } from "@/workspace/currentProject";
import {
  describeTranslationPath,
  ensureTextRows,
  numberText,
  optionalText,
  textsForApi,
  textsFrom,
  type Texts,
} from "@/workspace/formFields";
import type { ResourceReference } from "@/platform/references";
import { referenceLink } from "@/workspace/referenceLinks";
import { heroBlock, mediaBlocks, previewLanguages, textBlocks, textIn, type PreviewBlock, type PreviewModel } from "@/workspace/preview";
import { filledFields, translationStatus } from "@/workspace/translationStatus";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import { useResourceEditor, type ResourceEditor } from "@/workspace/useResourceEditor";
import { AREA_KIND_HINTS, AREA_KIND_LABELS, AREA_KINDS, kindOf, PARENT_KINDS, placeTypeLabel, settingForKind, settingForType, typeForKind, type AreaKind } from "./placeTree";
import NewFloorPlanDialog from "../maps/NewFloorPlanDialog.vue";
import NewMapDialog from "../maps/NewMapDialog.vue";
import AreaMapEditor from "@/components/spatial/AreaMapEditor.vue";
import type { Bounds, CanvasMarker } from "@/components/map/GeoMapCanvas.vue";
import { listAssets, type Asset, type MediaBinding } from "@/platform/assets";
import { createFloorPlan, listFloorPlans, type FloorPlan } from "@/platform/floorPlans";
import { askConfirm } from "@/stores/confirm";
import { listMaps, type GeoMap } from "@/platform/maps";
import { fetchSpatialLink, setSpatialLink, type SpatialLink } from "@/platform/places";
import { showToast } from "@/stores/toast";
import { ApiError } from "@/platform/api";

const props = defineProps<{ placeId: string }>();
const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);
const languageCodes = () => languages.value.map((l) => l.languageCode);

type TextKey = keyof PlaceTranslation;

const TEXT_META: Record<TextKey, TextFieldMeta> = {
  title: { label: "Title", multiline: false },
  summary: { label: "Summary", multiline: true, helper: "One or two sentences shown in lists and cards." },
  description: { label: "Description", multiline: true },
  visitorInformation: { label: "Visitor information", multiline: true, helper: "Opening hours, tickets, how to get there." },
  accessibilityInformation: { label: "Accessibility information", multiline: true, helper: "Step-free access, surfaces, seating, assistance." },
};
const GROUPS: TextFieldGroup[] = [{ id: "main", label: null, keys: [...PLACE_TEXT_FIELDS] }];
const FIELD_NAMES: Record<string, string> = {
  slug: "Slug",
  type: "Type",
  // The setting follows the type (DECISIONS.md D-057); the backend names it `environment` (`03` §5).
  setting: "Type",
  environment: "Type",
  parentPlaceId: "Parent place",
  internalName: "Internal name",
};

// A Place's media (owner request 2026-11-04, backend D-041): a primary image for its page and cards, and a gallery.
const MEDIA_SLOTS: MediaSlot[] = [
  { usage: "HERO_IMAGE", label: "Primary image", accept: ["IMAGE"], recommended: true },
  { usage: "GALLERY_IMAGE", label: "Gallery", accept: ["IMAGE"], multiple: true },
];

// Other Places, for the "Inside" choice.
const allPlaces = ref<Place[]>([]);
// The media library: the media slots' names and previews, and the new floor plan's image choice.
const libraryAssets = ref<Asset[]>([]);

const form = reactive({
  slug: "",
  type: "SITE" as PlaceType,
  parentPlaceId: "",
  internalName: "",
  featured: false,
  translations: {} as Record<string, Texts<TextKey>>,
  triggers: [] as TriggerForm[],
  media: [] as MediaBinding[],
});
// Whether "Place setup" shows the parent choice: a sub-place, or about to become one.
const subPlace = ref(false);
// The triggers as last loaded or saved; the form is reset from them with the Place.
const savedTriggers = ref<Trigger[]>([]);

/** The editable state from the form, for a DRAFT save and a working copy alike. */
function input(place: Place): Omit<UpdatePlaceInput, "version"> {
  return {
    slug: form.slug,
    type: form.type,
    setting: chosenSetting.value,
    parentPlaceId: form.parentPlaceId || null,
    internalName: optionalText(form.internalName),
    // Places are located through their map, not by coordinates of their own; stored values pass through.
    latitude: place.latitude,
    longitude: place.longitude,
    featured: form.featured,
    translations: textsForApi(PLACE_TEXT_FIELDS, languageCodes(), form.translations),
    media: form.media.map((m) => ({ ...m })),
  };
}

/** The area's floor plan or map editor on this page, saved with it (D-115). */
const companion = shallowRef<ResourceEditor<any> | null>(null);

const editor = useResourceEditor<Place>({
  kind: "place",
  alsoDirty: () => !!companion.value?.dirty,
  source: () => props.placeId,
  languages,
  defaultLanguage,
  async load() {
    const [place, places, triggers, library] = await Promise.all([
      fetchPlace(projectId.value, props.placeId),
      listPlaces(projectId.value),
      listTargetTriggers(projectId.value, "PLACE", props.placeId),
      listAssets(projectId.value),
    ]);
    allPlaces.value = places;
    libraryAssets.value = library;
    savedTriggers.value = triggers;
    return place;
  },
  async save(place, version) {
    // Triggers are rows of their own and do not move the Place's version: saved first, put back when it is refused.
    const { saved, triggers } = await saveWithTriggers(projectId.value, "PLACE", place.id, form.triggers, () =>
      updatePlace(projectId.value, place.id, { version, ...input(place) }),
    );
    savedTriggers.value = triggers;
    allPlaces.value = allPlaces.value.map((p) => (p.id === saved.id ? saved : p));
    return saved;
  },
  workingCopy: {
    kind: "places",
    projectId: () => projectId.value,
    payload: (place) => placeWorkingCopyPayload(input(place)),
    // Triggers are not in the working copy (backend D-026): "Save draft" saves them live around it.
    async around(place, save) {
      const { saved, triggers } = await saveWithTriggers(projectId.value, "PLACE", place.id, form.triggers, save);
      savedTriggers.value = triggers;
      return saved;
    },
    fromResponse: placeFromResponse,
  },
  changeStatus: (place, target, version) => changePlaceStatus(projectId.value, place.id, target, version),
  loadReferences: (place) => fetchPlaceReferences(projectId.value, place.id),
  resetForm(place) {
    form.slug = place.slug;
    form.type = place.type;
    form.parentPlaceId = place.parentPlaceId ?? "";
    subPlace.value = !!place.parentPlaceId;
    form.internalName = place.internalName ?? "";
    form.featured = place.featured;
    form.translations = Object.fromEntries(
      Object.entries(place.translations).map(([code, t]) => [code, textsFrom(PLACE_TEXT_FIELDS, t)]),
    );
    form.triggers = savedTriggers.value.map(triggerToForm);
    form.media = place.media.map((m) => ({ ...m }));
  },
  ensureLanguageRows: () => ensureTextRows(PLACE_TEXT_FIELDS, languageCodes(), form.translations),
  formState: () => form,
  validate() {
    const found: Record<string, string> = {};
    if (!SLUG_PATTERN.test(form.slug)) found.slug = "Use lowercase Latin letters, digits, and single hyphens.";
    if (subPlace.value && !form.parentPlaceId) found.parentPlaceId = "Choose the parent place, or make it a top-level place.";
    return found;
  },
  describePath: (path) =>
    /^media\[/.test(path) ? "Media" : /^triggers\[/.test(path) ? "How visitors reach it" : describeTranslationPath(path, languages.value, TEXT_META) ?? FIELD_NAMES[path] ?? path,
});

const heading = computed(() => (editor.resource ? placeTitle(editor.resource, null, defaultLanguage.value) : "Place"));
/*
 * "Place setup" (`12` §3 Place, DECISIONS.md D-030, D-057): the level of the creation dialog, editable, then the map
 * or floor plan link. The setting is not shown: it follows the type (`settingForType`). It cannot change while a
 * map or floor plan is linked (the backend refuses it, `environment` LINKED), so the type offers only the types of
 * the saved setting then; the link step follows the saved setting, since linking applies at once.
 */
const parentTitle = computed(() => {
  const parentId = editor.resource?.parentPlaceId;
  const parent = parentId ? allPlaces.value.find((p) => p.id === parentId) : undefined;
  return parentId ? (parent ? placeTitle(parent, null, defaultLanguage.value) : "another place") : null;
});
const subtitle = computed(() => {
  const place = editor.resource;
  if (!place) return "";
  const level = parentTitle.value ? `inside ${parentTitle.value}` : "top-level place";
  return `${placeTypeLabel(place.type)} · ${level}`;
});
// A trigger that opens this place links to its own "How visitors reach it" card.
const toReference = (r: ResourceReference) => referenceLink(projectId.value, r, { resourceType: "PLACE", resourceId: props.placeId });

/** The parent choices: Places that are not archived, not this one, and not inside it (no cycles, `03` §5). */
const parentChoices = computed(() => {
  const inside = new Set<string>([props.placeId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of allPlaces.value) {
      if (p.parentPlaceId && inside.has(p.parentPlaceId) && !inside.has(p.id)) {
        inside.add(p.id);
        grew = true;
      }
    }
  }
  // Only areas that can hold this kind: a Floor in a Building, a Room in a Floor or Building, … (D-113).
  const holds = PARENT_KINDS[kindOf({ type: form.type, setting: chosenSetting.value })];
  return allPlaces.value
    .filter((p) => !inside.has(p.id) && (p.status !== "ARCHIVED" || p.id === form.parentPlaceId))
    .filter((p) => holds.includes(kindOf(p)) || p.id === editor.resource?.parentPlaceId)
    .map((p) => ({ id: p.id, label: `${placeTitle(p, null, defaultLanguage.value)} · ${AREA_KIND_LABELS[kindOf(p)]}` }));
});
function chooseLevel(sub: boolean) {
  subPlace.value = sub;
  form.parentPlaceId = sub ? form.parentPlaceId || parentChoices.value[0]?.id || "" : "";
}

/** The setting the Place has now; the link step works on it until a changed setting is saved. */
const savedSetting = computed<PlaceSetting>(() => editor.resource?.setting ?? "OUTDOOR");
/** The setting the form's type gives; an unchanged type keeps the saved setting, whatever it is. */
const chosenSetting = computed<PlaceSetting>(() => {
  const place = editor.resource;
  if (!place) return "OUTDOOR";
  return form.type === place.type ? place.setting : settingForType(form.type, place.setting);
});
const settingChanged = computed(() => !!editor.resource && chosenSetting.value !== editor.resource.setting);
const settingLocked = computed(() => !!(link.value.mapId || link.value.floorPlanId));
const settingError = computed(() => editor.fieldError("setting") ?? editor.fieldError("environment"));
/*
 * The area's kind (D-113): Building, Floor, Room (floor plan) or Place (map). Choosing one sets the type, and with it
 * the setting, saved with the page. A kind of the other setting is refused while a map or floor plan is attached.
 */
const formKind = computed<AreaKind>(() => kindOf({ type: form.type, setting: chosenSetting.value }));
function kindLocked(kind: AreaKind): boolean {
  return settingLocked.value && settingForKind(kind) !== savedSetting.value;
}
function chooseKind(kind: AreaKind) {
  if (!editor.editable || kindLocked(kind) || formKind.value === kind) return;
  const saved = editor.resource;
  form.type = saved && kindOf(saved) === kind ? saved.type : typeForKind(kind);
  // A parent that cannot hold this kind is dropped; the author picks another.
  if (form.parentPlaceId && !parentChoices.value.some((o) => o.id === form.parentPlaceId)) form.parentPlaceId = "";
}
// The map or floor plan the Place's page shows; linking applies at once (mockup place setup).
const maps = ref<GeoMap[]>([]);
const floorPlans = ref<FloorPlan[]>([]);
const link = ref<SpatialLink>({ mapId: null, floorPlanId: null });
const linking = ref(false);
const creatingLink = ref(false);

async function loadSpatial() {
  try {
    [maps.value, floorPlans.value, link.value] = await Promise.all([
      listMaps(projectId.value),
      listFloorPlans(projectId.value),
      fetchSpatialLink(projectId.value, props.placeId),
    ]);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
  }
}
watch(() => props.placeId, loadSpatial, { immediate: true });

// The area's saved map, for the page preview (`12` §3, D-014); its edits are in the map card below (D-114).
const linkedMap = computed(() =>
  editor.resource && savedSetting.value === "OUTDOOR" && link.value.mapId ? (maps.value.find((m) => m.id === link.value.mapId) ?? null) : null,
);
const linkedMapView = computed(() =>
  linkedMap.value ? { lat: linkedMap.value.initialLatitude, lng: linkedMap.value.initialLongitude, zoom: linkedMap.value.initialZoom } : { lat: 0, lng: 0, zoom: 2 },
);
const linkedMapBounds = computed<Bounds | null>(() => {
  const m = linkedMap.value;
  if (!m || m.minLatitude === null || m.minLongitude === null || m.maxLatitude === null || m.maxLongitude === null) return null;
  return [
    [m.minLatitude, m.minLongitude],
    [m.maxLatitude, m.maxLongitude],
  ];
});
const linkedMapMarkers = computed<CanvasMarker[]>(() =>
  (linkedMap.value?.placements ?? []).map((p, i) => {
    const place = p.resourceType === "PLACE" ? allPlaces.value.find((x) => x.id === p.resourceId) : undefined;
    return {
      key: `${p.resourceType}:${p.resourceId}`,
      lat: p.latitude,
      lng: p.longitude,
      label: String(i + 1),
      title: place ? placeTitle(place, null, defaultLanguage.value) : p.resourceType === "POI" ? "Point of interest" : "Area",
    };
  }),
);


// The Place as visitors would open it, from the live form (`12` §3 Resource editors, DECISIONS.md D-014).
const preview = computed<PreviewModel | null>(() => {
  if (!editor.resource) return null;
  const { language, fallbackName, codes } = previewLanguages(languages.value, editor.activeLanguage, defaultLanguage.value);
  const blocks: PreviewBlock[] = [
    ...heroBlock(form.media, libraryAssets.value, codes),
    { type: "facts", items: [{ label: "", value: placeTypeLabel(form.type) }, ...(parentTitle.value ? [{ label: "In", value: parentTitle.value }] : [])] },
    ...textBlocks(form.translations, [
      { key: "summary", label: "Summary" },
      { key: "description", label: "Description" },
      { key: "visitorInformation", label: "Visitor information", heading: "Visit" },
      { key: "accessibilityInformation", label: "Accessibility information", heading: "Accessibility" },
    ], codes),
    ...mediaBlocks(form.media, libraryAssets.value, codes),
  ];
  if (linkedMap.value) blocks.push({ type: "map", view: linkedMapView.value, bounds: linkedMapBounds.value, markers: linkedMapMarkers.value, mapId: linkedMap.value.id });
  return { kindLabel: "Place", placeId: props.placeId, target: { type: "PLACE", id: props.placeId }, language, fallbackName, title: textIn(form.translations, "title", codes), blocks };
});

async function changeLink(id: string) {
  linking.value = true;
  try {
    link.value = await setSpatialLink(projectId.value, props.placeId, savedSetting.value === "INDOOR" ? { mapId: null, floorPlanId: id || null } : { mapId: id || null, floorPlanId: null });
    await loadSpatial();
    showToast(id ? "Linked" : "Unlinked", id ? "The place page shows it now." : "The place no longer shows a map or floor plan.");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    showToast("The link was not changed", e.platformUnavailable ? "The UNICHE platform is not reachable." : Object.values(e.fieldMessages()).join(" ") || e.message, "error");
  } finally {
    linking.value = false;
  }
}

/*
 * The floor plan of an indoor area (D-114): uploaded here, then edited here. The first plan of the area is the one
 * edited; more than one (made before Spatial Areas) are listed by name.
 */
const areaPlans = computed(() =>
  floorPlans.value.filter((f) => f.placeId === props.placeId && f.status !== "ARCHIVED").sort((a, b) => a.sortOrder - b.sortOrder),
);
const pickingPlanImage = ref(false);
const creatingPlan = ref(false);
async function startPlanUpload() {
  if (!libraryAssets.value.length) libraryAssets.value = await listAssets(projectId.value);
  pickingPlanImage.value = true;
}
async function onPlanImage(a: Asset) {
  pickingPlanImage.value = false;
  creatingPlan.value = true;
  try {
    await createFloorPlan(projectId.value, { internalName: heading.value, assetId: a.id, placeId: props.placeId });
    await loadSpatial();
    showToast("Floor plan added", "Place the points on it, then save.", "success");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    showToast("The floor plan was not added", e.platformUnavailable ? "The UNICHE platform is not reachable." : e.message, "error");
  } finally {
    creatingPlan.value = false;
  }
}
async function removePlans() {
  if (companion.value?.dirty) return showToast("Save first", "Save or undo the floor plan changes before removing it.", "warning");
  const ok = await askConfirm({
    title: "Remove the floor plan from this area?",
    body: "The plan and its points are kept in the project but no longer belong to this area. You can then upload another one.",
    confirmLabel: "Remove",
    cancelLabel: "Keep it",
    danger: true,
  });
  if (ok) await changeLink("");
}

async function removeMap() {
  if (companion.value?.dirty) return showToast("Save first", "Save or undo the map changes before removing it.", "warning");
  const ok = await askConfirm({
    title: "Remove the map from this area?",
    body: "The map and its points are kept in the project but no longer belong to this area. You can then find the area again.",
    confirmLabel: "Remove",
    cancelLabel: "Keep it",
    danger: true,
  });
  if (ok) await changeLink("");
}

async function startNewLink() {
  if (savedSetting.value === "INDOOR" && !libraryAssets.value.length) libraryAssets.value = await listAssets(projectId.value);
  creatingLink.value = true;
}

async function onLinkCreated() {
  creatingLink.value = false;
  await loadSpatial();
  showToast("Created and linked", "The place page shows it now.");
}



// The Translations panel counts the fields the content list counts for its completion dots.
const translationRows = computed(() => translationStatus(languages.value, PLACE_TEXT_FIELDS.length, (code) => filledFields(form.translations[code], PLACE_TEXT_FIELDS)));
</script>

<template>
  <EditorShell
    tabbed
    :editor="editor"
    back-label="Spatial Areas"
    :back-to="{ name: 'places', params: { projectId } }"
    :title="heading"
    :subtitle="subtitle"
    activation-hint="Activate it once the default-language title is set."
    :reference-link="toReference"
    :pending="languagesLoading"
    :translations="translationRows"
    :preview="preview"
    :companion="companion"
    :companion-title="`${savedSetting === 'INDOOR' ? 'Floor plan' : 'Map'} of ${heading}`"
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
      title-required-hint="Required in the default language before the place can be activated."
    />

    <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="place-setup-heading">
      <div class="flex flex-wrap items-baseline gap-2 border-b px-5 py-3.5">
        <h2 id="place-setup-heading" class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Area setup</h2>
      </div>
      <div class="flex flex-col gap-4 px-5 py-4">
        <div class="flex flex-col gap-2" role="group" aria-labelledby="setup-kind-label">
          <span id="setup-kind-label" class="small-label">1 · What is it?</span>
          <div class="grid max-w-[44rem] grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              v-for="kind in AREA_KINDS"
              :key="kind"
              type="button"
              :aria-pressed="formKind === kind"
              :disabled="!editor.editable || kindLocked(kind)"
              class="flex flex-col gap-1 rounded-lg border-[1.5px] px-3.5 py-3 text-left disabled:opacity-50"
              :class="formKind === kind ? 'border-primary bg-[#f5f0fb]' : 'border-gray-200 bg-white hover:border-primary'"
              @click="chooseKind(kind)"
            >
              <span class="text-sm font-bold">
                <span v-if="formKind === kind" aria-hidden="true" class="text-primary">✓ </span>{{ AREA_KIND_LABELS[kind] }}
              </span>
              <span class="text-xs text-muted-foreground">{{ AREA_KIND_HINTS[kind] }}</span>
            </button>
          </div>
          <span v-if="settingError" class="text-xs font-semibold text-destructive">⚠ {{ settingError }}</span>
          <span v-else-if="settingLocked" class="text-xs text-muted-foreground">
            To make it a {{ savedSetting === "INDOOR" ? "Place" : "Building, Floor or Room" }}, first remove its
            {{ savedSetting === "INDOOR" ? "floor plan" : "map" }} below.
          </span>
        </div>

        <div class="flex flex-col gap-2" role="group" aria-labelledby="setup-level-label">
          <span id="setup-level-label" class="small-label">2 · Level</span>
          <div class="grid max-w-[35rem] grid-cols-2 gap-2.5">
            <button
              v-for="level in ([[false, 'Top-level area', 'Stands on its own'], [true, 'Inside another area', 'A floor in a building, a room on a floor…']] as const)"
              :key="String(level[0])"
              type="button"
              :aria-pressed="subPlace === level[0]"
              :disabled="!editor.editable || (level[0] && !parentChoices.length)"
              class="flex flex-col gap-1 rounded-lg border-[1.5px] px-3.5 py-3 text-left disabled:opacity-50"
              :class="subPlace === level[0] ? 'border-primary bg-[#f5f0fb]' : 'border-gray-200 bg-white hover:border-primary'"
              @click="chooseLevel(level[0])"
            >
              <span class="text-sm font-bold">
                <span v-if="subPlace === level[0]" aria-hidden="true" class="text-primary">✓ </span>{{ level[1] }}
              </span>
              <span class="text-xs text-muted-foreground">{{ level[2] }}</span>
            </button>
          </div>
          <template v-if="subPlace">
            <label for="f-parent" class="small-label">Inside</label>
            <select
              id="f-parent"
              v-model="form.parentPlaceId"
              :disabled="!editor.editable"
              class="field-input max-w-[35rem]"
              :aria-invalid="editor.fieldError('parentPlaceId') ? 'true' : undefined"
              :aria-describedby="editor.fieldError('parentPlaceId') ? 'err-PlaceEditorView-1' : undefined"
              :class="{ invalid: editor.fieldError('parentPlaceId') }"
            >
              <option value="" disabled>Choose the area it is in…</option>
              <option v-for="o in parentChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <span v-if="editor.fieldError('parentPlaceId')" id="err-PlaceEditorView-1" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("parentPlaceId") }}</span>
          </template>
        </div>

        <!-- 3 · Floor plan, uploaded and edited here (D-114). -->
        <div v-if="savedSetting === 'INDOOR' && !settingChanged" class="flex flex-col gap-2" data-path="floorPlan">
          <div class="flex flex-wrap items-baseline gap-2">
            <span class="small-label">3 · Floor plan</span>
            <button v-if="areaPlans.length && editor.editable" type="button" class="ml-auto text-xs font-bold text-destructive" @click="removePlans">
              Remove floor plan
            </button>
          </div>
          <div v-if="!areaPlans.length" class="flex flex-col items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-5">
            <p class="text-sm text-gray-700">Upload an image of this {{ placeTypeLabel(form.type).toLowerCase() }}'s floor plan, then place its points on it.</p>
            <button
              type="button"
              class="rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-50"
              :disabled="!editor.resource || editor.resource.status === 'ARCHIVED' || creatingPlan"
              @click="startPlanUpload"
            >
              {{ creatingPlan ? "Adding…" : "Upload the floor plan" }}
            </button>
          </div>
          <template v-else>
            <AreaFloorPlanEditor
              :key="areaPlans[0].id"
              :project-id="projectId"
              :plan-id="areaPlans[0].id"
              :area-id="placeId"
              :area-label="heading"
              :languages="languages"
              :default-language="defaultLanguage"
              @editor="companion = $event"
            />
            <p v-if="areaPlans.length > 1" class="text-xs text-muted-foreground">
              Also attached, from before: {{ areaPlans.slice(1).map((p) => p.internalName).join(", ") }}.
            </p>
          </template>
        </div>
        <!-- 3 · Map, found and edited here (D-114). -->
        <div v-else-if="savedSetting === 'OUTDOOR' && !settingChanged" class="flex flex-col gap-2" data-path="map">
          <div class="flex flex-wrap items-baseline gap-2">
            <span class="small-label">3 · Map</span>
            <button v-if="link.mapId && editor.editable" type="button" class="ml-auto text-xs font-bold text-destructive" @click="removeMap">
              Remove map
            </button>
          </div>
          <div v-if="!link.mapId" class="flex flex-col items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-5">
            <p class="text-sm text-gray-700">Find this place on the map and frame the area visitors see, then place its points on it.</p>
            <button
              type="button"
              class="rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-white disabled:opacity-50"
              :disabled="!editor.resource || editor.resource.status === 'ARCHIVED'"
              @click="startNewLink"
            >
              Find the area on the map
            </button>
          </div>
          <AreaMapEditor
            v-else
            :key="link.mapId"
            :project-id="projectId"
            :map-id="link.mapId"
            :area-id="placeId"
            :area-label="heading"
            :languages="languages"
            :default-language="defaultLanguage"
            @editor="companion = $event"
          />
        </div>
        <p v-else class="text-xs text-[#855400]">
          A {{ placeTypeLabel(form.type).toLowerCase() }} has a {{ chosenSetting === "INDOOR" ? "floor plan" : "map" }}: save first, then add it here.
        </p>
      </div>
    </section>

    <MediaSlots
      :project-id="projectId"
      :slots="MEDIA_SLOTS"
      :media="form.media"
      :assets="libraryAssets"
      :languages="languages"
      :default-language="defaultLanguage"
      :readonly="!editor.editable"
      :field-error="editor.fieldError"
      @uploaded="libraryAssets.unshift($event)"
    />

    <TriggersCard
      :triggers="form.triggers"
      :readonly="!editor.editable"
      :field-error="editor.fieldError"
      :position="{ latitude: numberText(editor.resource?.latitude), longitude: numberText(editor.resource?.longitude) }"
      position-label="Use the place's position"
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
            :class="{ invalid: editor.fieldError('slug') }"
            aria-describedby="f-slug-help"
          />
          <span v-if="editor.fieldError('slug')" id="f-slug-help" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("slug") }}</span>
          <span v-else id="f-slug-help" class="text-xs text-muted-foreground">
            The place's address in the app and its QR target. Changing it breaks printed QR codes.
          </span>
        </div>
        <label class="flex items-center gap-2.5 text-sm font-semibold">
          <input v-model="form.featured" type="checkbox" :disabled="!editor.editable" class="h-4 w-4 accent-primary" />
          Featured: highlighted in the visitor app's lists
        </label>
      </div>
    </section>

  </EditorShell>

  <AssetPickerDialog
    v-if="pickingPlanImage"
    :project-id="projectId"
    title="Upload or choose the floor plan image"
    :assets="libraryAssets"
    :accept="['FLOOR_PLAN', 'IMAGE']"
    @close="pickingPlanImage = false"
    @pick="onPlanImage"
    @uploaded="libraryAssets.unshift($event)"
  />
  <NewMapDialog
    v-if="creatingLink && savedSetting === 'OUTDOOR'"
    :project-id="projectId"
    :places="allPlaces"
    :linked-place-ids="maps.flatMap((m) => (m.placeId ? [m.placeId] : []))"
    :default-language="defaultLanguage"
    :initial-query="heading"
    :initial-place-id="placeId"
    @close="creatingLink = false"
    @created="onLinkCreated"
  />
  <NewFloorPlanDialog
    v-if="creatingLink && savedSetting === 'INDOOR'"
    :project-id="projectId"
    :assets="libraryAssets"
    :places="allPlaces"
    :linked-place-ids="floorPlans.flatMap((f) => (f.placeId ? [f.placeId] : []))"
    :default-language="defaultLanguage"
    :initial-place-id="placeId"
    @close="creatingLink = false"
    @created="onLinkCreated"
    @uploaded="libraryAssets.unshift($event)"
  />
</template>
