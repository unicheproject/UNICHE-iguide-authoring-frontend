<script setup lang="ts">
import { computed, nextTick, reactive, ref } from "vue";
import EditorShell from "@/components/editor/EditorShell.vue";
import TranslationsPanel, { type TextFieldGroup, type TextFieldMeta } from "@/components/editor/TranslationsPanel.vue";
import MediaSlots, { type MediaSlot } from "@/components/media/MediaSlots.vue";
import TriggersCard from "@/components/editor/TriggersCard.vue";
import { listTargetTriggers, saveWithTriggers, triggerToForm, type Trigger, type TriggerForm } from "@/platform/triggers";
import { SLUG_PATTERN } from "@/lib/format";
import { listAssets, type Asset, type MediaBinding } from "@/platform/assets";
import {
  changeEventStatus,
  browserTimeZone,
  eventFromResponse,
  eventTitle,
  eventWorkingCopyPayload,
  fetchEvent,
  fetchEventReferences,
  fromLocalInput,
  OCCURRENCE_STATUSES,
  shiftLocal,
  effectiveEnd,
  toLocalInput,
  updateEvent,
  type CmsEvent,
  type EventTranslation,
  type OccurrenceStatus,
  type UpdateEventInput,
} from "@/platform/events";
import { listPlaces, placeTitle, type Place } from "@/platform/places";
import { listPois, poiTitle, type Poi } from "@/platform/pois";
import type { ResourceReference } from "@/platform/references";
import { listRoutes, routeTitle, type Route } from "@/platform/routes";
import { useCurrentProject } from "@/workspace/currentProject";
import { loadProjectSettings } from "@/workspace/projectSettings";
import { describeTranslationPath, ensureTextRows, optionalText, textsForApi, textsFrom, type Texts } from "@/workspace/formFields";
import { referenceLink } from "@/workspace/referenceLinks";
import { heroBlock, mediaBlocks, previewLanguages, textBlocks, textIn, type PreviewBlock, type PreviewModel } from "@/workspace/preview";
import { filledFields, translationStatus } from "@/workspace/translationStatus";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import { useResourceEditor } from "@/workspace/useResourceEditor";
import { parentOptions } from "../places/placeTree";

const props = defineProps<{ eventId: string }>();
const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);
const languageCodes = () => languages.value.map((l) => l.languageCode);

// Occurrence times are typed and shown in the Project timezone (`03` §15, CMS D-049); a Project without one uses
// this browser's. Read with the Event, before the form is filled.
const projectTimeZone = ref<string | null>(null);
const timeZone = computed(() => projectTimeZone.value ?? browserTimeZone);

type TextKey = keyof EventTranslation;
const TEXT_KEYS: TextKey[] = ["title", "summary", "description", "locationText"];

const TEXT_META: Record<TextKey, TextFieldMeta> = {
  title: { label: "Title", multiline: false },
  summary: { label: "Summary", multiline: true, helper: "Short text shown in lists: what happens and for whom." },
  description: { label: "Description", multiline: true },
  locationText: { label: "Location text", multiline: false, helper: "Where to meet, such as “Main entrance, by the ticket desk”." },
};
const GROUPS: TextFieldGroup[] = [
  { id: "main", label: null, keys: ["title", "summary", "description"] },
  { id: "where", label: "Where", keys: ["locationText"], open: true },
];
const MEDIA_SLOTS: MediaSlot[] = [
  { usage: "HERO_IMAGE", label: "Primary image", accept: ["IMAGE"], recommended: true },
  { usage: "GALLERY_IMAGE", label: "Gallery", accept: ["IMAGE"], multiple: true },
];

const FIELD_NAMES: Record<string, string> = {
  slug: "Slug",
  internalName: "Internal name",
  bookingUrl: "Booking URL",
  placeId: "Place",
  poiId: "Point of interest",
  routeId: "Route",
  occurrences: "Occurrences",
};

const places = ref<Place[]>([]);
const pois = ref<Poi[]>([]);
const routes = ref<Route[]>([]);
const assets = ref<Asset[]>([]);

interface OccurrenceForm {
  key: string;
  id: string | null;
  startsAt: string;
  endsAt: string;
  status: OccurrenceStatus;
}

// The Event as visitors would open it, from the live form (`12` §3, DECISIONS.md D-014).
const preview = computed<PreviewModel | null>(() => {
  if (!editor.resource) return null;
  const { language, fallbackName, codes } = previewLanguages(languages.value, editor.activeLanguage, defaultLanguage.value);
  const when = (o: OccurrenceForm) => {
    const start = fromLocalInput(o.startsAt, timeZone.value);
    const end = fromLocalInput(o.endsAt, timeZone.value);
    const fmt = (iso: string) =>
      new Date(iso).toLocaleString(language?.languageCode ?? undefined, { dateStyle: "medium", timeStyle: "short", timeZone: timeZone.value });
    return start ? fmt(start) + (end ? ` – ${fmt(end)}` : "") : "Date not set";
  };
  const blocks: PreviewBlock[] = [
    ...heroBlock(form.media, assets.value, codes),
    ...textBlocks(form.translations, [
      { key: "summary", label: "Summary" },
      { key: "locationText", label: "Location text", heading: "Where" },
      { key: "description", label: "Description" },
    ], codes),
    {
      type: "list",
      heading: "Dates",
      items: [...form.occurrences]
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map((o) => ({ title: when(o), subtitle: o.status === "CANCELLED" ? "Cancelled" : undefined, muted: o.status === "CANCELLED" })),
    },
    ...(form.bookingUrl.trim() ? [{ type: "link" as const, label: "Book", url: form.bookingUrl.trim() }] : []),
    ...mediaBlocks(form.media, assets.value, codes),
  ];
  const event = {
    occurrences: form.occurrences.flatMap((o) => {
      const startsAt = fromLocalInput(o.startsAt, timeZone.value);
      return startsAt ? [{ startsAt, endsAt: fromLocalInput(o.endsAt, timeZone.value) || null, status: o.status }] : [];
    }),
    placeId: form.placeId || null,
    poiId: form.poiId || null,
    routeId: form.routeId || null,
  };
  return { kindLabel: "Event", target: { type: "EVENT", id: props.eventId }, event, language, fallbackName, title: textIn(form.translations, "title", codes), blocks };
});

let keyCounter = 0;
const form = reactive({
  slug: "",
  placeId: "",
  poiId: "",
  routeId: "",
  bookingUrl: "",
  internalName: "",
  featured: false,
  translations: {} as Record<string, Texts<TextKey>>,
  occurrences: [] as OccurrenceForm[],
  media: [] as MediaBinding[],
  triggers: [] as TriggerForm[],
});
// The triggers as last loaded or saved; the form is reset from them with the Event.
const savedTriggers = ref<Trigger[]>([]);

/** The editable state from the form, for a DRAFT save and a working copy alike. */
function input(): Omit<UpdateEventInput, "version"> {
  return {
    slug: form.slug,
    placeId: form.placeId || null,
    poiId: form.poiId || null,
    routeId: form.routeId || null,
    bookingUrl: optionalText(form.bookingUrl),
    internalName: optionalText(form.internalName),
    featured: form.featured,
    translations: textsForApi(TEXT_KEYS, languageCodes(), form.translations),
    occurrences: form.occurrences.map((o) => ({
      id: o.id,
      startsAt: fromLocalInput(o.startsAt, timeZone.value)!,
      // Empty means a start time only (D-139).
      endsAt: fromLocalInput(o.endsAt, timeZone.value),
      status: o.status,
    })),
    media: form.media.map((m) => ({ ...m })),
  };
}

const editor = useResourceEditor<CmsEvent>({
  kind: "event",
  source: () => props.eventId,
  languages,
  defaultLanguage,
  async load() {
    const [event, allPlaces, allPois, allRoutes, library, triggers, settings] = await Promise.all([
      fetchEvent(projectId.value, props.eventId),
      listPlaces(projectId.value),
      listPois(projectId.value),
      listRoutes(projectId.value),
      listAssets(projectId.value),
      listTargetTriggers(projectId.value, "EVENT", props.eventId),
      loadProjectSettings(projectId.value),
    ]);
    projectTimeZone.value = settings?.timezone ?? null;
    savedTriggers.value = triggers;
    places.value = allPlaces;
    pois.value = allPois;
    routes.value = allRoutes;
    assets.value = library;
    return event;
  },
  async save(event, version) {
    // Triggers are rows of their own and do not move the Event's version: saved first, put back when it is refused.
    const { saved, triggers } = await saveWithTriggers(projectId.value, "EVENT", event.id, form.triggers, () =>
      updateEvent(projectId.value, event.id, { version, ...input() }),
    );
    savedTriggers.value = triggers;
    return saved;
  },
  workingCopy: {
    kind: "events",
    projectId: () => projectId.value,
    payload: () => eventWorkingCopyPayload(input()),
    // Triggers are not in the working copy (backend D-026): "Save draft" saves them live around it.
    async around(event, save) {
      const { saved, triggers } = await saveWithTriggers(projectId.value, "EVENT", event.id, form.triggers, save);
      savedTriggers.value = triggers;
      return saved;
    },
    fromResponse: eventFromResponse,
  },
  changeStatus: (event, target, version) => changeEventStatus(projectId.value, event.id, target, version),
  loadReferences: (event) => fetchEventReferences(projectId.value, event.id),
  resetForm(event) {
    form.slug = event.slug;
    form.placeId = event.placeId ?? "";
    form.poiId = event.poiId ?? "";
    form.routeId = event.routeId ?? "";
    form.bookingUrl = event.bookingUrl ?? "";
    form.internalName = event.internalName ?? "";
    form.featured = event.featured;
    form.translations = Object.fromEntries(Object.entries(event.translations).map(([code, t]) => [code, textsFrom(TEXT_KEYS, t)]));
    form.occurrences = event.occurrences.map((o) => ({
      key: `o-${++keyCounter}`,
      id: o.id,
      startsAt: toLocalInput(o.startsAt, timeZone.value),
      endsAt: o.endsAt ? toLocalInput(o.endsAt, timeZone.value) : "",
      status: o.status,
    }));
    form.media = event.media.map((m) => ({ ...m }));
    form.triggers = savedTriggers.value.map(triggerToForm);
  },
  ensureLanguageRows: () => ensureTextRows(TEXT_KEYS, languageCodes(), form.translations),
  formState: () => form,
  validate() {
    const found: Record<string, string> = {};
    if (!SLUG_PATTERN.test(form.slug)) found.slug = "Use lowercase Latin letters, digits, and single hyphens.";
    const url = form.bookingUrl.trim();
    if (url && !/^https?:\/\/[^\s/]+/i.test(url)) found.bookingUrl = "An address starting with https:// or http://.";
    form.occurrences.forEach((o, i) => {
      const start = fromLocalInput(o.startsAt, timeZone.value);
      const end = fromLocalInput(o.endsAt, timeZone.value);
      if (!start) found[`occurrences[${i}].startsAt`] = "Set when it starts.";
      if (start && end && Date.parse(end) <= Date.parse(start)) found[`occurrences[${i}].endsAt`] = "It must end after it starts.";
    });
    return found;
  },
  describePath(path) {
    const occurrence = /^occurrences\[(\d+)\]/.exec(path);
    if (occurrence) return `Occurrence ${Number(occurrence[1]) + 1}`;
    if (/^media\[/.test(path)) return "Media";
    if (/^triggers\[/.test(path)) return "How visitors reach it";
    return describeTranslationPath(path, languages.value, TEXT_META) ?? FIELD_NAMES[path] ?? path;
  },
});

// A trigger that opens this event links to its own "How visitors reach it" card.
const toReference = (r: ResourceReference) => referenceLink(projectId.value, r, { resourceType: "EVENT", resourceId: props.eventId });

const heading = computed(() => (editor.resource ? eventTitle(editor.resource, defaultLanguage.value) : "Event"));
const subtitle = computed(() => (editor.resource ? "Event" : ""));

// Where ------------------------------------------------------------------------------------------------

/** Archived resources cannot be chosen, but the current choice stays listed so it is not lost silently. */
function choices<T extends { id: string; status: string }>(list: T[], current: string, title: (item: T) => string) {
  return list
    .filter((item) => item.status !== "ARCHIVED" || item.id === current)
    .map((item) => ({ id: item.id, label: item.status === "ACTIVE" ? title(item) : `${title(item)} (${item.status.toLowerCase()})` }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const placeChoices = computed(() => {
  const options = parentOptions(places.value, defaultLanguage.value);
  const current = places.value.find((p) => p.id === form.placeId);
  if (current && !options.some((o) => o.id === current.id)) {
    options.push({ id: current.id, label: `${placeTitle(current, null, defaultLanguage.value)} (archived)` });
  }
  return options;
});
/** Where a new geo-proximity area starts: the chosen point of interest's position, else the chosen place's. */
const eventPosition = computed(() => {
  const poi = pois.value.find((p) => p.id === form.poiId);
  const place = places.value.find((p) => p.id === form.placeId);
  const at = poi && poi.latitude !== null && poi.longitude !== null ? poi
    : place && place.latitude !== null && place.longitude !== null ? place : null;
  return at ? { latitude: String(at.latitude), longitude: String(at.longitude) } : null;
});

const poiChoices = computed(() => choices(pois.value, form.poiId, (p) => poiTitle(p, defaultLanguage.value)));
const routeChoices = computed(() => choices(routes.value, form.routeId, (r) => routeTitle(r, defaultLanguage.value)));

// Occurrences --------------------------------------------------------------------------------------------

const now = Date.now();

/** Over: past its end, or past its start day when it has no end (D-139). */
function ended(o: OccurrenceForm): boolean {
  const end = effectiveEnd(fromLocalInput(o.startsAt, timeZone.value), fromLocalInput(o.endsAt, timeZone.value), timeZone.value);
  return !!end && Date.parse(end) < now;
}

function occurrenceError(index: number): string | undefined {
  const prefix = `occurrences[${index}]`;
  const messages = Object.entries(editor.errors).filter(([p]) => p.startsWith(prefix)).map(([, m]) => m);
  return messages.length ? [...new Set(messages)].join(" ") : undefined;
}

async function addOccurrence(repeatWeekly = false) {
  const last = form.occurrences[form.occurrences.length - 1];
  let startsAt: string;
  let endsAt: string;
  if (last && last.startsAt) {
    const days = repeatWeekly ? 7 : 1;
    startsAt = shiftLocal(last.startsAt, days);
    // A start-only date repeats as one.
    endsAt = last.endsAt ? shiftLocal(last.endsAt, days) : "";
  } else {
    // Tomorrow 10:00 to 11:00 in the Project timezone.
    const tomorrow = shiftLocal(toLocalInput(new Date().toISOString(), timeZone.value), 1).slice(0, 10);
    startsAt = `${tomorrow}T10:00`;
    endsAt = `${tomorrow}T11:00`;
  }
  const key = `o-${++keyCounter}`;
  form.occurrences.push({ key, id: null, startsAt, endsAt, status: "SCHEDULED" });
  await nextTick();
  document.getElementById(`occ-start-${key}`)?.focus();
}

/** Keeps the list in time order after an edit, the order visitors see. */
function sortOccurrences() {
  form.occurrences.sort((a, b) => (a.startsAt < b.startsAt ? -1 : a.startsAt > b.startsAt ? 1 : 0));
}

const upcomingCount = computed(() => form.occurrences.filter((o) => !ended(o) && o.status === "SCHEDULED").length);

function chipClass(selected: boolean) {
  return selected ? "border-primary bg-primary text-white" : "border-gray-200 bg-white text-gray-700 hover:border-primary";
}

// The Translations panel counts the fields the content list counts for its completion dots.
const translationRows = computed(() => translationStatus(languages.value, 3, (code) => filledFields(form.translations[code], ["title", "summary", "description"] as const)));
</script>

<template>
  <EditorShell
    tabbed
    :editor="editor"
    back-label="Events"
    :back-to="{ name: 'events', params: { projectId } }"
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
      title-required-hint="Required in the default language before the event can be activated."
    />

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="flex flex-wrap items-center gap-2.5 border-b px-5 py-3.5">
        <h2 class="flex-1 text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">
          Occurrences ({{ form.occurrences.length }})
        </h2>
        <!-- `03` §15: the Project timezone renders the times; a Project without one uses the browser's. -->
        <span class="text-xs text-muted-foreground">
          <template v-if="projectTimeZone">Times in <span class="font-mono">{{ projectTimeZone }}</span>, the Project's timezone</template>
          <template v-else>Times in <span class="font-mono">{{ browserTimeZone }}</span>, this browser's timezone: the Project has none set</template>
        </span>
      </div>
      <p v-if="form.occurrences.length && !upcomingCount" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-[#855400]">
        ⚠ No upcoming scheduled date: visitors will not see this event in the calendar.
      </p>
      <p v-if="editor.fieldError('occurrences')" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-destructive">
        ⚠ {{ editor.fieldError("occurrences") }}
      </p>

      <div v-if="form.occurrences.length" class="overflow-x-auto">
        <table class="w-full min-w-[38.75rem] border-collapse">
          <thead>
            <tr>
              <th id="occ-h-starts" class="th px-5">Starts</th>
              <th id="occ-h-ends" class="th px-3">Ends <span class="font-normal normal-case text-muted-foreground">(optional)</span></th>
              <th id="occ-h-status" class="th px-3">Status</th>
              <th class="th px-5"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(o, index) in form.occurrences" :key="o.key">
              <tr :class="{ 'opacity-60': ended(o) }">
                <td class="td px-5">
                  <!-- The visible column headers name the fields, with the row's number (`14` §4). -->
                  <span :id="`occ-row-${o.key}`" class="sr-only">Occurrence {{ index + 1 }}</span>
                  <input
                    :id="`occ-start-${o.key}`"
                    v-model="o.startsAt"
                    type="datetime-local"
                    :readonly="!editor.editable"
                    :aria-labelledby="`occ-row-${o.key} occ-h-starts`"
                    :aria-invalid="editor.fieldError(`occurrences[${index}].startsAt`) ? 'true' : undefined"
                    :aria-describedby="occurrenceError(index) ? `occ-error-${o.key}` : undefined"
                    class="field-input occ-input"
                    :class="{ invalid: editor.fieldError(`occurrences[${index}].startsAt`) }"
                    @change="sortOccurrences"
                  />
                </td>
                <td class="td px-3">
                  <input
                    v-model="o.endsAt"
                    type="datetime-local"
                    :readonly="!editor.editable"
                    :aria-labelledby="`occ-row-${o.key} occ-h-ends`"
                    :aria-invalid="editor.fieldError(`occurrences[${index}].endsAt`) ? 'true' : undefined"
                    :aria-describedby="occurrenceError(index) ? `occ-error-${o.key}` : undefined"
                    class="field-input occ-input"
                    :class="{ invalid: editor.fieldError(`occurrences[${index}].endsAt`) }"
                  />
                </td>
                <td class="td px-3">
                  <span v-if="ended(o)" class="tag bg-muted text-muted-foreground">Ended</span>
                  <div v-else class="flex gap-1" role="group" :aria-labelledby="`occ-row-${o.key} occ-h-status`">
                    <button
                      v-for="s in OCCURRENCE_STATUSES"
                      :key="s"
                      type="button"
                      :disabled="!editor.editable"
                      :aria-pressed="o.status === s"
                      class="rounded-full border-[1.5px] px-2.5 py-1 text-2xs font-bold disabled:cursor-default"
                      :class="o.status === s ? (s === 'CANCELLED' ? 'border-destructive bg-destructive text-white' : 'border-primary bg-primary text-white') : chipClass(false)"
                      @click="o.status = s"
                    >
                      {{ s === "SCHEDULED" ? "Scheduled" : "Cancelled" }}
                    </button>
                  </div>
                </td>
                <td class="td px-5 text-right">
                  <button
                    v-if="editor.editable"
                    type="button"
                    class="px-1 text-sm text-destructive"
                    :aria-label="`Remove occurrence ${index + 1}`"
                    @click="form.occurrences.splice(index, 1)"
                  >
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="occurrenceError(index)">
                <td :id="`occ-error-${o.key}`" colspan="4" class="px-5 pb-2.5 text-xs font-semibold text-destructive">⚠ {{ occurrenceError(index) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p v-else class="px-5 py-4 text-sm text-muted-foreground">No dates yet. Add the first occurrence of the event.</p>

      <div class="flex flex-wrap items-center gap-3 border-t border-gray-100 px-5 py-3.5">
        <button
          type="button"
          class="rounded-full border bg-muted px-4 py-2 text-2xs font-bold uppercase tracking-[0.06em] text-gray-700 disabled:opacity-50"
          :disabled="!editor.editable"
          @click="addOccurrence()"
        >
          Add occurrence
        </button>
        <button
          v-if="editor.editable && form.occurrences.length"
          type="button"
          class="text-xs font-bold text-primary"
          @click="addOccurrence(true)"
        >
          Repeat weekly
        </button>
        <span class="ml-auto text-xs text-muted-foreground">Ended occurrences disappear from the visitor app automatically.</span>
      </div>
    </section>

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="border-b px-5 py-3.5">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Where and booking</h2>
      </div>
      <div class="flex flex-col gap-3.5 px-5 py-4">
        <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13.75rem),1fr))] gap-3.5">
          <div class="flex flex-col gap-1.5">
            <label for="f-place" class="small-label">Place</label>
            <select id="f-place" v-model="form.placeId" :disabled="!editor.editable" class="field-input" :aria-invalid="editor.fieldError('placeId') ? 'true' : undefined" :aria-describedby="editor.fieldError('placeId') ? 'err-EventEditorView-1' : undefined" :class="{ invalid: editor.fieldError('placeId') }">
              <option value="">None</option>
              <option v-for="o in placeChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <span v-if="editor.fieldError('placeId')" id="err-EventEditorView-1" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("placeId") }}</span>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="f-poi" class="small-label">Point of interest</label>
            <select id="f-poi" v-model="form.poiId" :disabled="!editor.editable" class="field-input" :aria-invalid="editor.fieldError('poiId') ? 'true' : undefined" :aria-describedby="editor.fieldError('poiId') ? 'err-EventEditorView-2' : undefined" :class="{ invalid: editor.fieldError('poiId') }">
              <option value="">None</option>
              <option v-for="o in poiChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <span v-if="editor.fieldError('poiId')" id="err-EventEditorView-2" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("poiId") }}</span>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="f-route" class="small-label">Route</label>
            <select id="f-route" v-model="form.routeId" :disabled="!editor.editable" class="field-input" :aria-invalid="editor.fieldError('routeId') ? 'true' : undefined" :aria-describedby="editor.fieldError('routeId') ? 'err-EventEditorView-3' : undefined" :class="{ invalid: editor.fieldError('routeId') }">
              <option value="">None</option>
              <option v-for="o in routeChoices" :key="o.id" :value="o.id">{{ o.label }}</option>
            </select>
            <span v-if="editor.fieldError('routeId')" id="err-EventEditorView-3" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("routeId") }}</span>
          </div>
        </div>
        <span class="text-xs text-muted-foreground">All optional. While the event uses them, they cannot be deactivated or archived.</span>
        <div class="flex flex-col gap-1.5">
          <label for="f-booking" class="small-label">Booking URL</label>
          <input
            id="f-booking"
            v-model="form.bookingUrl"
            :readonly="!editor.editable"
            type="url"
            inputmode="url"
            spellcheck="false"
            placeholder="https://"
            class="field-input"
            :aria-invalid="editor.fieldError('bookingUrl') ? 'true' : undefined"
            :aria-describedby="editor.fieldError('bookingUrl') ? 'err-EventEditorView-4' : undefined"
            :class="{ invalid: editor.fieldError('bookingUrl') }"
          />
          <span v-if="editor.fieldError('bookingUrl')" id="err-EventEditorView-4" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("bookingUrl") }}</span>
          <span v-else class="text-xs text-muted-foreground">Where visitors book or buy tickets. Leave empty when no booking is needed.</span>
        </div>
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
      :position="eventPosition"
      :position-label="form.poiId ? 'Use the point of interest\'s position' : 'Use the place\'s position'"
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
            :aria-describedby="editor.fieldError('slug') ? 'err-EventEditorView-5' : undefined"
            :class="{ invalid: editor.fieldError('slug') }"
          />
          <span v-if="editor.fieldError('slug')" id="err-EventEditorView-5" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("slug") }}</span>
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
.td {
  border-bottom: 1px solid #f3f4f6;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  vertical-align: middle;
}
.occ-input {
  padding: 0.375rem 0.5rem;
  font-size: 0.875rem;
}
.tag {
  display: inline-block;
  border-radius: 9999px;
  padding: 0.125rem 0.5rem;
  font-size: 0.625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
}
</style>
