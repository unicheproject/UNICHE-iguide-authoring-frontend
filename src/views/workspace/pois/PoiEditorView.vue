<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import FloorPlacement from "@/components/FloorPlacement.vue";
import GeoPicker, { type GeoArea, type GeoPoint } from "@/components/GeoPicker.vue";
import { listFloorPlans, type FloorPlan } from "@/platform/floorPlans";
import { listMaps, type GeoMap } from "@/platform/maps";
import EditorShell from "@/components/editor/EditorShell.vue";
import TranslationsPanel, { type TextFieldGroup, type TextFieldMeta } from "@/components/editor/TranslationsPanel.vue";
import TriggersCard from "@/components/editor/TriggersCard.vue";
import MediaSlots, { type MediaSlot } from "@/components/media/MediaSlots.vue";
import { SLUG_PATTERN } from "@/lib/format";
import { listAssets, type Asset, type MediaBinding } from "@/platform/assets";
import { assignableCategories, listCategories, type Category } from "@/platform/categories";
import { listPlaces, placeTitle, type Place } from "@/platform/places";
import { listTargetTriggers, saveWithTriggers, triggerToForm, type Trigger, type TriggerForm } from "@/platform/triggers";
import {
  changePoiStatus,
  fetchPoi,
  fetchPoiReferences,
  listPois,
  POI_CODE_PATTERN,
  poiFromResponse,
  poiTitle,
  poiWorkingCopyPayload,
  updatePoi,
  type Poi,
  type PoiTranslation,
  type UpdatePoiInput,
} from "@/platform/pois";
import type { ResourceReference } from "@/platform/references";
import { useCurrentProject } from "@/workspace/currentProject";
import {
  checkCoordinates,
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
import { referenceLink } from "@/workspace/referenceLinks";
import { heroBlock, mediaBlocks, previewLanguages, textBlocks, textIn, type PreviewBlock, type PreviewModel } from "@/workspace/preview";
import { POI_TEXT_FIELDS } from "@/platform/pois";
import { filledFields, translationStatus } from "@/workspace/translationStatus";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import { useResourceEditor } from "@/workspace/useResourceEditor";
import { parentOptions } from "../places/placeTree";

const props = defineProps<{ poiId: string }>();
const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);
const languageCodes = () => languages.value.map((l) => l.languageCode);

type TextKey = keyof PoiTranslation;
const TEXT_KEYS: TextKey[] = ["title", "summary", "description", "instructions", "accessibilityInformation"];

const TEXT_META: Record<TextKey, TextFieldMeta> = {
  title: { label: "Title", multiline: false },
  summary: { label: "Summary", multiline: true, helper: "Short text shown in lists; aim for a reading level a twelve-year-old follows." },
  description: { label: "Description", multiline: true },
  instructions: { label: "Instructions", multiline: true, helper: "How to find it and what to do when standing there." },
  accessibilityInformation: {
    label: "Accessibility information",
    multiline: true,
    helper: "Physical access, sensory conditions, quiet spaces, assistance, what is not accessible.",
  },
};
const GROUPS: TextFieldGroup[] = [
  { id: "main", label: null, keys: ["title", "summary", "description"] },
  // `12` §3: instructions and accessibility information sit in a collapsed "Practical details" card.
  { id: "practical", label: "Practical details", keys: ["instructions", "accessibilityInformation"], open: false },
];
// The mockup's media slots of a Point of Interest.
const MEDIA_SLOTS: MediaSlot[] = [
  { usage: "HERO_IMAGE", label: "Primary image", accept: ["IMAGE"], recommended: true },
  { usage: "VIDEO", label: "Video", accept: ["VIDEO"] },
  { usage: "AUDIO_NARRATION", label: "Audio narration", accept: ["AUDIO"], perLanguage: true },
  { usage: "GALLERY_IMAGE", label: "Gallery", accept: ["IMAGE"], multiple: true },
  // `03` lines 521-531: a 3D model (GLB, view only) always comes with a poster image describing the object.
  {
    usage: "MODEL",
    label: "3D model",
    accept: ["THREE_D_MODEL"],
    requires: "MODEL_POSTER",
    hint: "A GLB file visitors can turn in a viewer.",
  },
  {
    usage: "MODEL_POSTER",
    label: "3D model poster",
    accept: ["IMAGE"],
    hint: "Shown while the model loads; its alternative text describes the object.",
  },
];

const FIELD_NAMES: Record<string, string> = {
  slug: "Slug",
  placeId: "Place",
  categoryId: "Category",
  code: "Exhibit code",
  latitude: "Latitude",
  longitude: "Longitude",
  estimatedVisitMinutes: "Estimated visit minutes",
  internalName: "Internal name",
};

// Places for the Place choice, and the other points of interest for the site map.
const places = ref<Place[]>([]);
const categories = ref<Category[]>([]);
const allPois = ref<Poi[]>([]);
// The media library, for the slots' names and previews.
const assets = ref<Asset[]>([]);

const form = reactive({
  slug: "",
  placeId: "",
  categoryId: "",
  code: "",
  internalName: "",
  latitude: "",
  longitude: "",
  estimatedVisitMinutes: "",
  featured: false,
  translations: {} as Record<string, Texts<TextKey>>,
  media: [] as MediaBinding[],
  triggers: [] as TriggerForm[],
});
// The triggers as last loaded or saved; the form is reset from them with the POI.
const savedTriggers = ref<Trigger[]>([]);

/** The editable state from the form, for a DRAFT save and a working copy alike. */
function input(): Omit<UpdatePoiInput, "version"> {
  return {
    slug: form.slug,
    placeId: form.placeId || null,
    categoryId: form.categoryId || null,
    code: optionalText(form.code),
    internalName: optionalText(form.internalName),
    latitude: optionalNumber(form.latitude),
    longitude: optionalNumber(form.longitude),
    estimatedVisitMinutes: optionalNumber(form.estimatedVisitMinutes),
    featured: form.featured,
    translations: textsForApi(TEXT_KEYS, languageCodes(), form.translations),
    media: form.media.map((m) => ({ ...m })),
  };
}

const editor = useResourceEditor<Poi>({
  kind: "point of interest",
  source: () => props.poiId,
  languages,
  defaultLanguage,
  async load() {
    const [poi, allPlaces, pois, library, allCategories, triggers, allMaps, allPlans] = await Promise.all([
      fetchPoi(projectId.value, props.poiId),
      listPlaces(projectId.value),
      listPois(projectId.value),
      listAssets(projectId.value),
      listCategories(projectId.value),
      listTargetTriggers(projectId.value, "POI", props.poiId),
      listMaps(projectId.value),
      listFloorPlans(projectId.value),
    ]);
    maps.value = allMaps;
    floorPlans.value = allPlans;
    savedTriggers.value = triggers;
    places.value = allPlaces;
    categories.value = allCategories;
    allPois.value = pois;
    assets.value = library;
    return poi;
  },
  async save(poi, version) {
    // Triggers are rows of their own and do not move the POI's version: saved first, put back when it is refused.
    const { saved, triggers } = await saveWithTriggers(projectId.value, "POI", poi.id, form.triggers, () =>
      updatePoi(projectId.value, poi.id, { version, ...input() }),
    );
    savedTriggers.value = triggers;
    return saved;
  },
  workingCopy: {
    kind: "pois",
    projectId: () => projectId.value,
    payload: () => poiWorkingCopyPayload(input()),
    // Triggers are not in the working copy (backend D-026): "Save draft" saves them live around it.
    async around(poi, save) {
      const { saved, triggers } = await saveWithTriggers(projectId.value, "POI", poi.id, form.triggers, save);
      savedTriggers.value = triggers;
      return saved;
    },
    fromResponse: poiFromResponse,
  },
  changeStatus: (poi, target, version) => changePoiStatus(projectId.value, poi.id, target, version),
  loadReferences: (poi) => fetchPoiReferences(projectId.value, poi.id),
  resetForm(poi) {
    form.slug = poi.slug;
    form.placeId = poi.placeId ?? "";
    form.categoryId = poi.categoryId ?? "";
    form.code = poi.code ?? "";
    form.internalName = poi.internalName ?? "";
    form.latitude = numberText(poi.latitude);
    form.longitude = numberText(poi.longitude);
    form.estimatedVisitMinutes = numberText(poi.estimatedVisitMinutes);
    form.featured = poi.featured;
    form.translations = Object.fromEntries(Object.entries(poi.translations).map(([code, t]) => [code, textsFrom(TEXT_KEYS, t)]));
    form.media = poi.media.map((m) => ({ ...m }));
    form.triggers = savedTriggers.value.map(triggerToForm);
  },
  ensureLanguageRows: () => ensureTextRows(TEXT_KEYS, languageCodes(), form.translations),
  formState: () => form,
  validate() {
    const found: Record<string, string> = {};
    if (!SLUG_PATTERN.test(form.slug)) found.slug = "Use lowercase Latin letters, digits, and single hyphens.";
    const code = form.code.trim();
    if (code && (code.length > 32 || !POI_CODE_PATTERN.test(code))) {
      found.code = "Letters, digits, and single hyphens, at most 32 characters.";
    }
    checkCoordinates(form.latitude, form.longitude, found);
    const minutes = form.estimatedVisitMinutes.trim();
    if (minutes && !isWholeNumber(minutes, 1, 1440)) found.estimatedVisitMinutes = "A whole number of minutes between 1 and 1440.";
    const model = form.media.findIndex((m) => m.usage === "MODEL");
    if (model >= 0 && !form.media.some((m) => m.usage === "MODEL_POSTER")) {
      found[`media[${model}].usage`] = "Add a 3D model poster image too.";
    }
    return found;
  },
  describePath: (path) =>
    /^media\[/.test(path) ? "Media" : /^triggers\[/.test(path) ? "How visitors reach it" : (describeTranslationPath(path, languages.value, TEXT_META) ?? FIELD_NAMES[path] ?? path),
});

// A trigger that opens this poi links to its own "How visitors reach it" card.
const toReference = (r: ResourceReference) => referenceLink(projectId.value, r, { resourceType: "POI", resourceId: props.poiId });

const heading = computed(() => (editor.resource ? poiTitle(editor.resource, defaultLanguage.value) : "Point of interest"));
const subtitle = computed(() => {
  const p = editor.resource;
  return p ? ["Point of interest", p.code ? `exhibit ${p.code}` : null].filter(Boolean).join(" · ") : "";
});
const placeChoices = computed(() => parentOptions(places.value, defaultLanguage.value));
const categoryChoices = computed(() => assignableCategories(categories.value, "POI", defaultLanguage.value));
const categoryMissing = computed(() => !!form.categoryId && !categoryChoices.value.some((o) => o.id === form.categoryId));
const placeMissing = computed(() => !!form.placeId && !placeChoices.value.some((o) => o.id === form.placeId));

// Site map: the other points of interest as dots; the area comes from every saved coordinate in the
// Project, so it stays put while the author moves this pin.
// The Point of Interest as visitors would open it, from the live form (`12` §3, DECISIONS.md D-014).
const preview = computed<PreviewModel | null>(() => {
  if (!editor.resource) return null;
  const { language, fallbackName, codes } = previewLanguages(languages.value, editor.activeLanguage, defaultLanguage.value);
  const place = places.value.find((p) => p.id === form.placeId);
  const facts = [
    ...(form.code.trim() ? [{ label: "No.", value: form.code.trim() }] : []),
    ...(form.estimatedVisitMinutes.trim() ? [{ label: "Visit", value: `${form.estimatedVisitMinutes.trim()} min` }] : []),
    ...(place ? [{ label: "In", value: placeTitle(place, editor.activeLanguage, defaultLanguage.value) }] : []),
  ];
  const blocks: PreviewBlock[] = [
    ...heroBlock(form.media, assets.value, codes),
    { type: "facts", items: facts },
    ...textBlocks(form.translations, [
      { key: "summary", label: "Summary" },
      { key: "description", label: "Description" },
      { key: "instructions", label: "Instructions", heading: "When you are there" },
      { key: "accessibilityInformation", label: "Accessibility information", heading: "Accessibility" },
    ], codes),
    ...mediaBlocks(form.media, assets.value, codes),
  ];
  const coordinate = (v: string) => (v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const where = { placeId: form.placeId || null, categoryId: form.categoryId || null, lat: coordinate(form.latitude), lng: coordinate(form.longitude) };
  return { kindLabel: "Point of interest", target: { type: "POI", id: props.poiId }, poi: where, language, fallbackName, title: textIn(form.translations, "title", codes), blocks };
});
function toPoint(lat: number | null, lng: number | null, title?: string): GeoPoint[] {
  return lat !== null && lng !== null ? [{ lat, lng, title }] : [];
}
const mapOthers = computed(() =>
  allPois.value
    .filter((p) => p.id !== props.poiId && p.status !== "ARCHIVED")
    .flatMap((p) => toPoint(p.latitude, p.longitude, poiTitle(p, defaultLanguage.value))),
);
const mapAnchors = computed(() => [
  ...(editor.resource ? toPoint(editor.resource.latitude, editor.resource.longitude) : []),
  ...places.value.filter((p) => p.status !== "ARCHIVED").flatMap((p) => toPoint(p.latitude, p.longitude)),
]);
/*
 * The site map is framed on the area the point of interest belongs to: the Geographic Map of its Place, or of the
 * nearest parent Place that has one (owner request 2026-11-04). Without one, every saved coordinate frames it.
 */
const maps = ref<GeoMap[]>([]);
const areaMap = computed(() => {
  const seen = new Set<string>();
  let placeId: string | null = form.placeId || null;
  while (placeId && !seen.has(placeId)) {
    seen.add(placeId);
    const id = placeId;
    const found = maps.value.find((m) => m.placeId === id && m.status !== "ARCHIVED" && m.minLatitude !== null);
    if (found) return found;
    placeId = places.value.find((p) => p.id === id)?.parentPlaceId ?? null;
  }
  return null;
});
const mapArea = computed<GeoArea | null>(() => {
  const m = areaMap.value;
  return m && m.minLatitude !== null && m.minLongitude !== null && m.maxLatitude !== null && m.maxLongitude !== null
    ? [[m.minLatitude, m.minLongitude], [m.maxLatitude, m.maxLongitude]]
    : null;
});
/*
 * Indoors (D-104): a point inside an indoor Place, or inside a Place within one, is placed on that Place's floor plans,
 * not on a geographic map. The nearest indoor Place up the chain that has floor plans gives them; without any, the
 * nearest indoor Place is named so the author knows where to add one.
 */
const floorPlans = ref<FloorPlan[]>([]);
const placeChain = computed(() => {
  const chain: Place[] = [];
  const seen = new Set<string>();
  let id: string | null = form.placeId || null;
  while (id && !seen.has(id)) {
    seen.add(id);
    const place = places.value.find((p) => p.id === id);
    if (!place) break;
    chain.push(place);
    id = place.parentPlaceId;
  }
  return chain;
});
const indoorPlace = computed(() => {
  const indoor = placeChain.value.filter((p) => p.setting === "INDOOR");
  return indoor.find((p) => floorPlans.value.some((f) => f.placeId === p.id && f.status !== "ARCHIVED")) ?? indoor[0] ?? null;
});
const indoorPlans = computed(() =>
  indoorPlace.value ? floorPlans.value.filter((f) => f.placeId === indoorPlace.value!.id && f.status !== "ARCHIVED") : [],
);
function placedTitle(type: "POI" | "PLACE", id: string): string {
  if (type === "POI") {
    const p = allPois.value.find((x) => x.id === id);
    return p ? poiTitle(p, defaultLanguage.value) : "Point of interest";
  }
  const p = places.value.find((x) => x.id === id);
  return p ? placeTitle(p, null, defaultLanguage.value) : "Place";
}
async function reloadPlans() {
  floorPlans.value = await listFloorPlans(projectId.value);
}

function onMapPick(lat: string, lng: string) {
  form.latitude = lat;
  form.longitude = lng;
}

// The Translations panel counts the fields the content list counts for its completion dots.
const translationRows = computed(() => translationStatus(languages.value, POI_TEXT_FIELDS.length, (code) => filledFields(form.translations[code], POI_TEXT_FIELDS)));
</script>

<template>
  <EditorShell
    tabbed
    :editor="editor"
    back-label="Points of Interest"
    :back-to="{ name: 'pois', params: { projectId } }"
    :title="heading"
    :subtitle="subtitle"
    activation-hint="Activate it once the default-language title is set."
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
      title-required-hint="Required in the default language before it can be activated."
    />

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="border-b px-5 py-3.5">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Placement</h2>
      </div>
      <div class="flex flex-wrap items-start gap-4 px-5 py-4">
        <div class="flex min-w-0 flex-[1_1_13.75rem] flex-col gap-3.5">
          <div class="flex flex-col gap-1.5">
            <label for="f-place" class="small-label">Place</label>
            <select
              id="f-place"
              v-model="form.placeId"
              :disabled="!editor.editable"
              class="field-input"
              :aria-invalid="editor.fieldError('placeId') ? 'true' : undefined"
              :aria-describedby="editor.fieldError('placeId') ? 'err-PoiEditorView-1' : undefined"
              :class="{ invalid: editor.fieldError('placeId') }"
            >
              <option value="">Not inside a Place</option>
              <option v-if="placeMissing" :value="form.placeId">(archived or unavailable place)</option>
              <option v-for="o in placeChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <span v-if="editor.fieldError('placeId')" id="err-PoiEditorView-1" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("placeId") }}</span>
            <span v-else class="text-xs text-muted-foreground">
              Which building, floor or gallery holds it. Inside an indoor Place it is placed on its floor plans.
            </span>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="f-category" class="small-label">Category</label>
            <select
              id="f-category"
              v-model="form.categoryId"
              :disabled="!editor.editable"
              class="field-input"
              :aria-invalid="editor.fieldError('categoryId') ? 'true' : undefined"
              :aria-describedby="editor.fieldError('categoryId') ? 'err-PoiEditorView-2' : undefined"
              :class="{ invalid: editor.fieldError('categoryId') }"
            >
              <option value="">Uncategorised</option>
              <option v-if="categoryMissing" :value="form.categoryId">(archived or unavailable category)</option>
              <option v-for="o in categoryChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <span v-if="editor.fieldError('categoryId')" id="err-PoiEditorView-2" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("categoryId") }}</span>
            <span v-else class="text-xs text-muted-foreground">Drives filtering and grouping in the app.</span>
          </div>
          <div v-if="!indoorPlace" class="flex gap-2.5">
            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
              <label for="f-lat" class="small-label">Latitude</label>
              <input
                id="f-lat"
                v-model="form.latitude"
                :readonly="!editor.editable"
                inputmode="decimal"
                placeholder="—"
                class="field-input font-mono text-sm"
                :aria-invalid="editor.fieldError('latitude') ? 'true' : undefined"
                :aria-describedby="editor.fieldError('latitude') ? 'err-PoiEditorView-3' : undefined"
                :class="{ invalid: editor.fieldError('latitude') }"
              />
              <span v-if="editor.fieldError('latitude')" id="err-PoiEditorView-3" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("latitude") }}</span>
            </div>
            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
              <label for="f-lng" class="small-label">Longitude</label>
              <input
                id="f-lng"
                v-model="form.longitude"
                :readonly="!editor.editable"
                inputmode="decimal"
                placeholder="—"
                class="field-input font-mono text-sm"
                :aria-invalid="editor.fieldError('longitude') ? 'true' : undefined"
                :aria-describedby="editor.fieldError('longitude') ? 'err-PoiEditorView-4' : undefined"
                :class="{ invalid: editor.fieldError('longitude') }"
              />
              <span v-if="editor.fieldError('longitude')" id="err-PoiEditorView-4" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("longitude") }}</span>
            </div>
          </div>
        </div>
        <div v-if="indoorPlace" class="flex min-w-0 flex-[1_1_20rem] flex-col gap-1.5">
          <span class="small-label">Position in {{ placeTitle(indoorPlace, null, defaultLanguage) }}</span>
          <FloorPlacement
            :project-id="projectId"
            :plans="indoorPlans"
            :assets="assets"
            resource-type="POI"
            :resource-id="poiId"
            :title-of="placedTitle"
            :place-label="placeTitle(indoorPlace, null, defaultLanguage)"
            :disabled="!editor.editable || editor.resource?.status === 'ARCHIVED'"
            @changed="reloadPlans"
          />
        </div>
        <GeoPicker
          v-else
          class="flex-[1_1_16.25rem]"
          :label="areaMap ? areaMap.internalName : 'Site map'"
          :area="mapArea"
          :latitude="form.latitude"
          :longitude="form.longitude"
          :others="mapOthers"
          :anchors="mapAnchors"
          :disabled="!editor.editable"
          @pick="onMapPick"
        />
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
      :position="{ latitude: form.latitude, longitude: form.longitude }"
      position-label="Use this point's position"
    />

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="border-b px-5 py-3.5">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Details</h2>
      </div>
      <div class="flex flex-col gap-3.5 px-5 py-4">
        <div class="flex flex-wrap gap-3">
          <div class="flex min-w-40 flex-1 flex-col gap-1.5">
            <label for="f-code" class="small-label">Exhibit code</label>
            <input
              id="f-code"
              v-model="form.code"
              :readonly="!editor.editable"
              spellcheck="false"
              placeholder="KN-001"
              class="field-input font-mono text-sm"
              :aria-invalid="editor.fieldError('code') ? 'true' : undefined"
              :aria-describedby="editor.fieldError('code') ? 'err-PoiEditorView-5' : undefined"
              :class="{ invalid: editor.fieldError('code') }"
            />
            <span v-if="editor.fieldError('code')" id="err-PoiEditorView-5" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("code") }}</span>
            <span v-else class="text-xs text-muted-foreground">The number a visitor types to open this object.</span>
          </div>
          <div class="flex min-w-40 flex-1 flex-col gap-1.5">
            <label for="f-minutes" class="small-label">Estimated visit minutes</label>
            <input
              id="f-minutes"
              v-model="form.estimatedVisitMinutes"
              :readonly="!editor.editable"
              inputmode="numeric"
              placeholder="—"
              class="field-input font-mono text-sm"
              :aria-invalid="editor.fieldError('estimatedVisitMinutes') ? 'true' : undefined"
              :aria-describedby="editor.fieldError('estimatedVisitMinutes') ? 'err-PoiEditorView-6' : undefined"
              :class="{ invalid: editor.fieldError('estimatedVisitMinutes') }"
            />
            <span v-if="editor.fieldError('estimatedVisitMinutes')" id="err-PoiEditorView-6" class="text-xs font-semibold text-destructive">
              ⚠ {{ editor.fieldError("estimatedVisitMinutes") }}
            </span>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="f-slug" class="small-label">Slug</label>
          <input
            id="f-slug"
            v-model="form.slug"
            :readonly="!editor.editable"
            spellcheck="false"
            class="field-input font-mono text-sm"
            :aria-invalid="editor.fieldError('slug') ? 'true' : undefined"
            :aria-describedby="editor.fieldError('slug') ? 'err-PoiEditorView-7' : undefined"
            :class="{ invalid: editor.fieldError('slug') }"
          />
          <span v-if="editor.fieldError('slug')" id="err-PoiEditorView-7" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("slug") }}</span>
          <span v-else class="text-xs text-muted-foreground">Used in URLs and QR targets. Changing it breaks printed QR codes.</span>
        </div>
        <label class="flex items-center gap-2.5 text-sm font-semibold">
          <input v-model="form.featured" type="checkbox" :disabled="!editor.editable" class="h-4 w-4 accent-primary" />
          Featured: highlighted in the visitor app's lists
        </label>
      </div>
    </section>

  </EditorShell>
</template>
