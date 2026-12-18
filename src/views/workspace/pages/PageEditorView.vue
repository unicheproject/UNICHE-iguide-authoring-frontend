<script setup lang="ts">
/*
 * The Page builder (`12` §3 Page builder, `03` §12; DECISIONS.md D-127): a title per language, the layout, the menus
 * that open the Page, and its flat sections in order. A section's form is drawn from its schema, which the Template
 * answers with the kinds it offers (backend D-049): texts visitors read are written in the language chosen in the
 * Translations panel, settings are shared by all languages. "Add section" offers the Template's kinds; one whose
 * feature is off stays addable but says that visitors will not see it. A required value may be missing while the
 * Page is a draft; it shows in red and activation asks for it. An ACTIVE Page is edited through its working copy,
 * as every content kind. Menu items are live writes of Navigation (`03` §13), made here as a shortcut.
 */
import { computed, nextTick, reactive, ref } from "vue";
import { ArrowDown, ArrowUp, X } from "lucide-vue-next";
import EditorShell from "@/components/editor/EditorShell.vue";
import TranslationsPanel, { type TextFieldGroup, type TextFieldMeta } from "@/components/editor/TranslationsPanel.vue";
import AssetPickerDialog from "@/components/media/AssetPickerDialog.vue";
import AssetThumb from "@/components/media/AssetThumb.vue";
import SegmentedChoice from "@/components/SegmentedChoice.vue";
import { SLUG_PATTERN } from "@/lib/format";
import { ApiError } from "@/platform/api";
import type { Asset, AssetType } from "@/platform/assets";
import { categoryName, type Category } from "@/platform/categories";
import { listFloorPlans, type FloorPlan } from "@/platform/floorPlans";
import {
  addNavigationItem,
  createNavigation,
  listNavigations,
  removeNavigationItem,
  NAVIGATION_NAMES,
  type Navigation,
  type NavigationContext,
} from "@/platform/navigation";
import {
  changePageStatus,
  COMPONENT_TYPES,
  fetchPage,
  fetchPageReferences,
  missingValues,
  PAGE_LAYOUTS,
  pageFromResponse,
  pageTitle,
  pageWorkingCopyPayload,
  updatePage,
  type CmsPage,
  type ComponentSchema,
  type ComponentType,
  type PageLayout,
  type PageSection,
  type SchemaField,
} from "@/platform/pages";
import type { ResourceReference } from "@/platform/references";
import { fetchTemplate } from "@/platform/templates";
import { showToast } from "@/stores/toast";
import { useCurrentProject } from "@/workspace/currentProject";
import { describeTranslationPath, ensureTextRows, textsForApi, textsFrom, type Texts } from "@/workspace/formFields";
import { previewLanguages, storyImage, textIn, type PreviewBlock, type PreviewModel, type PreviewText } from "@/workspace/preview";
import { loadPreviewData, type PreviewData } from "@/workspace/previewData";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { CAPABILITY_NAMES, useProjectSettings } from "@/workspace/projectSettings";
import { referenceLink } from "@/workspace/referenceLinks";
import { filledFields, translationStatus } from "@/workspace/translationStatus";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";
import { useResourceEditor } from "@/workspace/useResourceEditor";
import type { Capability } from "@/platform/settings";

const props = defineProps<{ pageId: string }>();
const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const settings = useProjectSettings(projectId);
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);
const languageCodes = () => languages.value.map((l) => l.languageCode);

type TextKey = "title";
const TEXT_KEYS: TextKey[] = ["title"];
const TEXT_META: Record<TextKey, TextFieldMeta> = { title: { label: "Title", multiline: false } };
const GROUPS: TextFieldGroup[] = [{ id: "main", label: null, keys: ["title"] }];

// Everything a section may point at or list, and the Template's section kinds.
const data = ref<PreviewData | null>(null);
const floorPlans = ref<FloorPlan[]>([]);
const navigations = ref<Navigation[]>([]);
const schemas = ref<ComponentSchema[]>([]);
const assets = computed(() => data.value?.assets ?? []);
const schemaOf = (type: ComponentType) => schemas.value.find((s) => s.type === type);

/** A section of the form; `key` stays while it moves, `open` shows its settings. */
interface SectionForm extends PageSection {
  key: string;
  open: boolean;
}

let nextKey = 0;
const toForm = (s: PageSection, open = false): SectionForm => ({
  key: `s${nextKey++}`,
  open,
  id: s.id,
  componentType: s.componentType,
  configuration: { ...s.configuration },
  translations: Object.fromEntries(Object.entries(s.translations).map(([code, t]) => [code, { ...t }])),
});

const form = reactive({
  slug: "",
  layout: "STANDARD" as PageLayout,
  translations: {} as Record<string, Texts<TextKey>>,
  sections: [] as SectionForm[],
});

/** The editable state from the form, for a DRAFT save and a working copy alike. */
function input() {
  return {
    slug: form.slug,
    layout: form.layout,
    translations: textsForApi(TEXT_KEYS, languageCodes(), form.translations) as Record<string, { title: string | null }>,
    components: form.sections.map(({ id, componentType, configuration, translations }) => ({ id, componentType, configuration, translations })),
  };
}

const editor = useResourceEditor<CmsPage>({
  kind: "page",
  source: () => props.pageId,
  languages,
  defaultLanguage,
  async load() {
    const templateId = project.value.template?.id;
    const [page, preview, plans, menus, template] = await Promise.all([
      fetchPage(projectId.value, props.pageId),
      loadPreviewData(projectId.value),
      listFloorPlans(projectId.value),
      listNavigations(projectId.value),
      templateId ? fetchTemplate(templateId) : Promise.resolve(null),
    ]);
    data.value = preview;
    floorPlans.value = plans;
    navigations.value = menus;
    schemas.value = template?.componentSchemas ?? [];
    return page;
  },
  save: (page, version) => updatePage(projectId.value, page.id, { version, ...input() }),
  workingCopy: {
    kind: "pages",
    projectId: () => projectId.value,
    payload: () => pageWorkingCopyPayload(input()),
    fromResponse: pageFromResponse,
  },
  changeStatus: (page, target, version) => changePageStatus(projectId.value, page.id, target, version),
  loadReferences: (page) => fetchPageReferences(projectId.value, page.id),
  resetForm(page) {
    form.slug = page.slug;
    form.layout = page.layout;
    form.translations = Object.fromEntries(Object.entries(page.translations).map(([code, t]) => [code, textsFrom(TEXT_KEYS, t)]));
    // A section with an error stays open after a reload, so its field can be shown.
    const open = new Set(form.sections.filter((s) => s.open).map((s) => s.id));
    form.sections = page.components.map((s) => toForm(s, open.has(s.id)));
  },
  ensureLanguageRows() {
    ensureTextRows(TEXT_KEYS, languageCodes(), form.translations);
  },
  formState: () => ({ ...form, sections: form.sections.map(({ key: _key, open: _open, ...rest }) => rest) }),
  validate() {
    const found: Record<string, string> = {};
    if (!SLUG_PATTERN.test(form.slug)) found.slug = "Use lowercase Latin letters, digits, and single hyphens.";
    form.sections.forEach((s, i) => {
      for (const f of schemaOf(s.componentType)?.fields ?? []) {
        const value = s.configuration[f.key];
        if (f.kind === "INTEGER" && value !== undefined && value !== null && value !== "") {
          const n = Number(value);
          if (!Number.isInteger(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
            found[`components[${i}].configuration.${f.key}`] = `A whole number from ${f.min} to ${f.max}.`;
          }
        }
      }
    });
    return found;
  },
  describePath(path) {
    const m = /^components\[(\d+)\](?:\.(configuration|translations)\.(?:([^.]+)\.)?([^.]+))?/.exec(path);
    if (m) {
      const index = Number(m[1]);
      const s = form.sections[index];
      const schema = s && schemaOf(s.componentType);
      const field = m[4] && schema?.fields.find((f) => f.key === m[4]);
      const language = m[2] === "translations" && m[3] ? languages.value.find((l) => l.languageCode === m[3])?.displayName ?? m[3] : null;
      return `Section ${index + 1}${schema ? ` (${schema.name})` : ""}${field ? `, ${field.label}` : ""}${language ? ` (${language})` : ""}`;
    }
    if (path === "components") return "Sections";
    if (path === "layout") return "Layout";
    if (path === "slug") return "Slug";
    return describeTranslationPath(path, languages.value, TEXT_META) ?? path;
  },
});

const heading = computed(() => (editor.resource ? pageTitle(editor.resource, defaultLanguage.value) : "Page"));
const activeLanguageInfo = computed(() => editor.activeLanguageInfo);
const activeCode = computed(() => activeLanguageInfo.value?.languageCode ?? null);
const toReference = (r: ResourceReference) => referenceLink(projectId.value, r);

// Sections ------------------------------------------------------------------------------------------------

const announcement = ref("");
const fieldId = (s: SectionForm, f: SchemaField) => `pg-${s.key}-${f.key}`;
const fieldPath = (index: number, f: SchemaField) =>
  f.translatable ? `components[${index}].translations.${activeCode.value}.${f.key}` : `components[${index}].configuration.${f.key}`;

const capabilityOff = (schema: ComponentSchema | undefined) =>
  !!schema?.capability && settings.value?.featureConfiguration[schema.capability as Capability] === false;
const capabilityName = (schema: ComponentSchema) => CAPABILITY_NAMES[schema.capability as Capability] ?? schema.capability;

/** The kinds the Template offers, then the others, which are listed greyed with the reason (`12` §3). */
const addable = computed(() =>
  COMPONENT_TYPES.map((type) => ({ type, schema: schemaOf(type) })).sort((a, b) => Number(!a.schema) - Number(!b.schema)),
);
const NAMES: Record<ComponentType, string> = {
  HERO: "Hero",
  TEXT: "Text",
  IMAGE: "Image",
  VIDEO: "Video",
  AUDIO: "Audio",
  MODEL_VIEWER: "3D model",
  POI_LIST: "Points of Interest list",
  ROUTE_LIST: "Routes list",
  GUIDE_LIST: "Guides list",
  EVENT_LIST: "Events list",
  MAP: "Map",
  FLOOR_PLAN: "Floor plan",
  CATEGORY_NAVIGATION: "Category navigation",
};
const nameOf = (type: ComponentType) => schemaOf(type)?.name ?? NAMES[type];

function sectionName(s: SectionForm, index: number): string {
  const label = String(s.configuration.label ?? "").trim();
  return `section ${index + 1}, ${nameOf(s.componentType)}${label ? ` "${label}"` : ""}`;
}

/** One line under the section's name: its label, else its main text, else what it points at. */
function summary(s: SectionForm): string {
  const label = String(s.configuration.label ?? "").trim();
  if (label) return label;
  const code = activeCode.value ?? defaultLanguage.value;
  const texts = (code && s.translations[code]) || {};
  const text = texts.heading || texts.body || texts.caption;
  if (text) return text.length > 80 ? `${text.slice(0, 80)}…` : text;
  for (const f of schemaOf(s.componentType)?.fields ?? []) {
    const id = s.configuration[f.key];
    if (typeof id === "string" && id) {
      const title = referenceTitle(f, id);
      if (title) return title;
    }
  }
  return "";
}

async function addSection(type: ComponentType) {
  const schema = schemaOf(type);
  if (!schema) return;
  const configuration: Record<string, unknown> = {};
  for (const f of schema.fields) if (!f.translatable && f.defaultValue !== undefined) configuration[f.key] = f.defaultValue;
  const section = toForm({ id: null, componentType: type, configuration, translations: {} }, true);
  form.sections.push(section);
  announcement.value = `Added ${sectionName(section, form.sections.length - 1)} at the end.`;
  await nextTick();
  const first = schema.fields.find((f) => f.key !== "label");
  document.getElementById(first ? fieldId(section, first) : `pg-toggle-${section.key}`)?.focus();
}

function removeSection(index: number) {
  const [section] = form.sections.splice(index, 1);
  announcement.value = `Removed ${sectionName(section, index)}.`;
}

function move(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= form.sections.length) return;
  const [section] = form.sections.splice(index, 1);
  form.sections.splice(target, 0, section);
  announcement.value = `Moved ${sectionName(section, target)} to position ${target + 1} of ${form.sections.length}.`;
  void nextTick(() => {
    const id = `pg-move-${section.key}-${delta < 0 ? "up" : "down"}`;
    const button = document.getElementById(id) as HTMLButtonElement | null;
    (button && !button.disabled ? button : document.getElementById(id.replace(/-(up|down)$/, delta < 0 ? "-down" : "-up")))?.focus();
  });
}

/** The section's own errors, the active language's and those of no language; it opens to show them. */
function sectionErrors(index: number): string[] {
  const prefix = `components[${index}]`;
  const found = new Set<string>();
  for (const path of [prefix, `${prefix}.componentType`]) {
    const e = editor.fieldError(path);
    if (e) found.add(e);
  }
  return [...found];
}

function fieldError(index: number, f: SchemaField): string | undefined {
  return editor.fieldError(fieldPath(index, f));
}

function isOpen(s: SectionForm, index: number): boolean {
  if (s.open) return true;
  return (schemaOf(s.componentType)?.fields ?? []).some((f) => fieldError(index, f));
}

/** Required values still missing: the settings, and the texts in the default language (what activation asks for). */
function missing(s: SectionForm): string[] {
  return missingValues(schemaOf(s.componentType), s, defaultLanguage.value);
}

// Field values ----------------------------------------------------------------------------------------------

function textValue(s: SectionForm, f: SchemaField): string {
  if (!f.translatable) return String(s.configuration[f.key] ?? "");
  return (activeCode.value && s.translations[activeCode.value]?.[f.key]) || "";
}

function setText(s: SectionForm, f: SchemaField, value: string) {
  if (!f.translatable) {
    s.configuration[f.key] = value;
    return;
  }
  const code = activeCode.value;
  if (!code) return;
  s.translations[code] = { ...(s.translations[code] ?? {}), [f.key]: value };
}

function setNumber(s: SectionForm, f: SchemaField, value: string) {
  const trimmed = value.trim();
  s.configuration[f.key] = trimmed === "" ? null : Number(trimmed);
}

function choiceLabel(option: string): string {
  return option.charAt(0) + option.slice(1).toLowerCase().replace(/_/g, " ");
}

const live = <T extends { status: string }>(list: T[]) => list.filter((r) => r.status !== "ARCHIVED");
const lang = () => defaultLanguage.value;

/** The choices of a map, floor plan, or Category field; a Category list offers the scope its list shows. */
function referenceChoices(s: SectionForm, f: SchemaField): { id: string; title: string }[] {
  const d = data.value;
  if (!d) return [];
  if (f.kind === "MAP") return live(d.maps).map((m) => ({ id: m.id, title: m.internalName }));
  if (f.kind === "FLOOR_PLAN") return live(floorPlans.value).map((p) => ({ id: p.id, title: p.internalName }));
  if (f.kind === "CATEGORY") {
    const scope = s.componentType === "ROUTE_LIST" ? "ROUTE" : "POI";
    return live(d.categories)
      .filter((c: Category) => c.scope === scope)
      .map((c) => ({ id: c.id, title: categoryName(c, lang()) }));
  }
  return [];
}

function referenceTitle(f: SchemaField, id: string): string | null {
  const d = data.value;
  if (!d) return null;
  if (f.kind === "MAP") return d.maps.find((m) => m.id === id)?.internalName ?? null;
  if (f.kind === "FLOOR_PLAN") return floorPlans.value.find((p) => p.id === id)?.internalName ?? null;
  if (f.kind === "CATEGORY") {
    const c = d.categories.find((x) => x.id === id);
    return c ? categoryName(c, lang()) : null;
  }
  if (f.kind === "ASSET") return d.assets.find((a) => a.id === id)?.internalName ?? null;
  return null;
}

/** A reference visitors cannot follow: archived or gone. Readiness reports it as `DANGLING_REFERENCE`. */
function referenceWarning(s: SectionForm, f: SchemaField): string | null {
  const id = s.configuration[f.key];
  if (typeof id !== "string" || !id || !data.value) return null;
  const all: { id: string; status: string }[] =
    f.kind === "MAP" ? data.value.maps : f.kind === "FLOOR_PLAN" ? floorPlans.value : f.kind === "CATEGORY" ? data.value.categories : data.value.assets;
  const found = all.find((r) => r.id === id);
  if (!found) return "No longer available: choose another one.";
  if (found.status === "ARCHIVED") return "Archived: visitors do not see it. Choose another one.";
  return null;
}

const assetById = computed(() => new Map(assets.value.map((a) => [a.id, a])));
const picking = ref<{ section: SectionForm; field: SchemaField } | null>(null);

function pickAsset(asset: Asset) {
  const target = picking.value;
  picking.value = null;
  if (target) target.section.configuration[target.field.key] = asset.id;
}

function onUploaded(asset: Asset) {
  data.value?.assets.unshift(asset);
}

// Menus: live Navigation writes (`03` §13) --------------------------------------------------------------

const CONTEXTS: NavigationContext[] = ["PRIMARY", "FOOTER"];
const menuSaving = ref(false);
const menuOf = (c: NavigationContext) => navigations.value.find((m) => m.context === c) ?? null;
const itemIn = (c: NavigationContext) => menuOf(c)?.items.find((i) => i.itemType === "PAGE" && i.targetPageId === props.pageId) ?? null;

async function toggleMenu(c: NavigationContext) {
  const page = editor.resource;
  if (!page) return;
  menuSaving.value = true;
  try {
    const item = itemIn(c);
    let menu = menuOf(c);
    let next: Navigation;
    if (item && menu) {
      next = await removeNavigationItem(projectId.value, menu.id, item);
    } else {
      menu ??= await createNavigation(projectId.value, c);
      next = await addNavigationItem(projectId.value, menu.id, { itemType: "PAGE", targetPageId: page.id });
    }
    navigations.value = [...navigations.value.filter((m) => m.id !== next.id), next];
    showToast(item ? "Removed from the menu" : "Added to the menu", `${NAVIGATION_NAMES[c]}: visitors see the change on their next refresh.`);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "VERSION_CONFLICT") navigations.value = await listNavigations(projectId.value);
    const fields = Object.values(e.fieldMessages()).join(" ");
    showToast("The menu was not changed", e.platformUnavailable ? "The UNICHE platform is not reachable." : fields || e.message, "error");
  } finally {
    menuSaving.value = false;
  }
}

// Translations and preview ------------------------------------------------------------------------------

/** The title and every text written in the default language count for each language. */
const translationRows = computed(() => {
  const source = (code: string | null) =>
    form.sections.flatMap((s) => Object.entries((code && s.translations[code]) || {}).filter(([, v]) => v.trim()).map(([k]) => [s, k] as const));
  const counted = source(defaultLanguage.value);
  return translationStatus(languages.value, 1 + counted.length, (code) =>
    filledFields(form.translations[code], ["title"] as const) + counted.filter(([s, k]) => (s.translations[code]?.[k] ?? "").trim()).length,
  );
});

function textOf(s: SectionForm, key: string, codes: { active: string | null; fallback: string | null }): PreviewText {
  return textIn(s.translations as Record<string, Record<string, string>>, key, codes);
}

const preview = computed<PreviewModel | null>(() => {
  const d = data.value;
  if (!editor.resource || !d) return null;
  const { language, fallbackName, codes } = previewLanguages(languages.value, editor.activeLanguage, defaultLanguage.value);
  const ctx: PreviewContext = { data: d, language: codes.active, defaultLanguage: defaultLanguage.value };
  const blocks: PreviewBlock[] = [];
  for (const s of form.sections) {
    if (capabilityOff(schemaOf(s.componentType))) continue;
    const c = s.configuration;
    const heading = textOf(s, "heading", codes)?.text ?? "";
    const id = (key: string) => (typeof c[key] === "string" ? (c[key] as string) : "");
    switch (s.componentType) {
      case "HERO": {
        const image = id("imageAssetId") && storyImage(d.assets, id("imageAssetId"), codes);
        if (image) blocks.push({ type: "hero", image });
        blocks.push({ type: "text", heading, value: textOf(s, "subheading", codes), label: "Hero" });
        break;
      }
      case "TEXT":
        blocks.push({ type: "text", heading, value: textOf(s, "body", codes), label: "Text" });
        break;
      case "IMAGE": {
        const image = id("assetId") && storyImage(d.assets, id("assetId"), codes);
        if (image) blocks.push({ type: "gallery", images: [image] });
        break;
      }
      case "VIDEO":
      case "AUDIO": {
        const asset = d.assets.find((a) => a.id === id("assetId"));
        if (asset) blocks.push({ type: s.componentType === "VIDEO" ? "video" : "audio", heading: textOf(s, "caption", codes)?.text ?? "", url: asset.url });
        break;
      }
      case "POI_LIST":
      case "ROUTE_LIST":
      case "GUIDE_LIST":
      case "EVENT_LIST": {
        const type = ({ POI_LIST: "POI", ROUTE_LIST: "ROUTE", GUIDE_LIST: "GUIDE", EVENT_LIST: "EVENT" } as const)[s.componentType];
        const source: { id: string; status: string; featured?: boolean; categoryId?: string | null; categoryIds?: string[] }[] =
          type === "POI" ? d.pois : type === "ROUTE" ? d.routes : type === "GUIDE" ? d.guides : d.events;
        const category = id("categoryId");
        const items = source
          .filter((r) => r.status === "ACTIVE")
          .filter((r) => !c.featuredOnly || r.featured)
          .filter((r) => !category || r.categoryId === category || r.categoryIds?.includes(category))
          .slice(0, typeof c.limit === "number" ? c.limit : 6)
          .map((r) => ({ title: titleOf(ctx, { type, id: r.id }), target: { type, id: r.id } }));
        blocks.push({ type: "list", heading: heading || nameOf(s.componentType), items });
        break;
      }
      case "MAP": {
        const map = d.maps.find((m) => m.id === id("mapId"));
        if (map) {
          blocks.push({
            type: "map",
            view: { lat: map.initialLatitude, lng: map.initialLongitude, zoom: map.initialZoom },
            bounds: null,
            markers: [],
            mapId: map.id,
            name: heading || map.internalName,
          });
        }
        break;
      }
      case "CATEGORY_NAVIGATION": {
        const scope = c.scope === "ROUTE" ? "ROUTE" : "POI";
        const items = d.categories
          .filter((cat) => cat.status === "ACTIVE" && cat.scope === scope && !cat.parentCategoryId)
          .map((cat) => ({ title: (codes.active && cat.translations[codes.active]?.name?.trim()) || categoryName(cat, defaultLanguage.value) }));
        blocks.push({ type: "list", heading: heading || "Browse by category", items });
        break;
      }
      default:
        blocks.push({ type: "text", heading: heading || nameOf(s.componentType), value: null, label: nameOf(s.componentType) });
    }
  }
  return { kindLabel: "Page", language, fallbackName, title: textIn(form.translations, "title", codes), blocks };
});
</script>

<template>
  <EditorShell
    tabbed
    :editor="editor"
    back-label="Pages"
    :back-to="{ name: 'pages', params: { projectId } }"
    :title="heading"
    subtitle="Page"
    activation-hint="Activate it once it has a default-language title and at least one section, with every required value filled in."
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
      title-required-hint="Required in the default language before the page can be activated."
    />

    <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="sections-heading" data-path="components" tabindex="-1">
      <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b px-5 py-3.5">
        <h2 id="sections-heading" class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">
          Sections{{ activeLanguageInfo ? ` · ${activeLanguageInfo.displayName}` : "" }}
        </h2>
        <span class="flex-1 text-xs text-muted-foreground">In the order visitors see them; texts in the language chosen above</span>
      </div>
      <p v-if="editor.fieldError('components')" class="border-b border-gray-100 px-5 py-3 text-xs font-semibold text-destructive">
        ⚠ {{ editor.fieldError("components") }}
      </p>
      <p class="sr-only" aria-live="polite">{{ announcement }}</p>

      <ol>
        <li v-for="(s, index) in form.sections" :key="s.key" class="border-b border-gray-100 px-5 py-3" :data-path="`components[${index}]`" tabindex="-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span class="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-primary text-xs font-extrabold tabular-nums text-white" aria-hidden="true">
              {{ index + 1 }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-2xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">{{ nameOf(s.componentType) }}</span>
                <span v-if="missing(s).length" class="text-2xs font-bold text-destructive">Missing required {{ missing(s).length === 1 ? "value" : "values" }}</span>
                <span v-if="!schemaOf(s.componentType)" class="text-2xs font-bold text-[#855400]">Not offered by the Template</span>
                <span v-else-if="capabilityOff(schemaOf(s.componentType))" class="text-2xs font-bold text-[#855400]">
                  {{ capabilityName(schemaOf(s.componentType)!) }} is off: visitors do not see it
                </span>
              </div>
              <div class="truncate text-sm" :class="summary(s) ? 'font-semibold' : 'text-muted-foreground'">{{ summary(s) || "Not set up yet" }}</div>
            </div>
            <button
              :id="`pg-toggle-${s.key}`"
              type="button"
              class="rounded-full border px-3 py-1 text-2xs font-bold uppercase tracking-[0.06em]"
              :class="isOpen(s, index) ? 'border-primary text-primary' : 'bg-muted text-gray-700'"
              :aria-expanded="isOpen(s, index)"
              :aria-controls="`pg-body-${s.key}`"
              @click="s.open = !isOpen(s, index)"
            >
              {{ isOpen(s, index) ? "Close" : editor.editable ? "Configure" : "Show" }}
            </button>
            <div v-if="editor.editable" class="flex flex-none items-center gap-0.5">
              <button :id="`pg-move-${s.key}-up`" type="button" class="icon-button" :disabled="index === 0" :aria-label="`Move ${sectionName(s, index)} up`" title="Move up" @click="move(index, -1)">
                <ArrowUp class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                :id="`pg-move-${s.key}-down`"
                type="button"
                class="icon-button"
                :disabled="index === form.sections.length - 1"
                :aria-label="`Move ${sectionName(s, index)} down`"
                title="Move down"
                @click="move(index, 1)"
              >
                <ArrowDown class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button type="button" class="icon-button hover:!text-destructive" :aria-label="`Remove ${sectionName(s, index)}`" title="Remove" @click="removeSection(index)">
                <X class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <p v-for="e in sectionErrors(index)" :key="e" class="mt-1.5 text-xs font-semibold text-destructive sm:pl-8">⚠ {{ e }}</p>

          <div v-if="isOpen(s, index) && schemaOf(s.componentType)" :id="`pg-body-${s.key}`" class="mt-3 grid gap-3 sm:grid-cols-2 sm:pl-8">
            <div
              v-for="f in schemaOf(s.componentType)!.fields"
              :key="f.key"
              class="flex flex-col gap-1"
              :class="{ 'sm:col-span-2': f.kind === 'LONG_TEXT' || f.kind === 'ASSET' || f.key === 'heading' }"
              :data-path="fieldPath(index, f)"
            >
              <label v-if="f.kind !== 'BOOLEAN'" :for="fieldId(s, f)" class="small-label">
                {{ f.label }}<template v-if="f.translatable && activeLanguageInfo"> · {{ activeLanguageInfo.displayName }}</template>
                <span v-if="f.required" class="font-normal normal-case tracking-normal" :class="missing(s).includes(f.key) ? 'text-destructive' : 'text-muted-foreground'">
                  · required{{ f.translatable ? " in the default language" : "" }}
                </span>
              </label>

              <textarea
                v-if="f.kind === 'LONG_TEXT'"
                :id="fieldId(s, f)"
                :value="textValue(s, f)"
                :readonly="!editor.editable"
                :lang="activeCode ?? undefined"
                :dir="activeLanguageInfo?.direction.toLowerCase()"
                class="field-input min-h-28 resize-y leading-relaxed"
                :class="{ invalid: fieldError(index, f) }"
                :aria-invalid="fieldError(index, f) ? 'true' : undefined"
                @input="setText(s, f, ($event.target as HTMLTextAreaElement).value)"
              ></textarea>
              <input
                v-else-if="f.kind === 'TEXT'"
                :id="fieldId(s, f)"
                :value="textValue(s, f)"
                :readonly="!editor.editable"
                :lang="f.translatable ? activeCode ?? undefined : undefined"
                :dir="f.translatable ? activeLanguageInfo?.direction.toLowerCase() : undefined"
                maxlength="255"
                :placeholder="f.key === 'label' ? 'Only you see it, in this list' : undefined"
                class="field-input"
                :class="{ invalid: fieldError(index, f) }"
                :aria-invalid="fieldError(index, f) ? 'true' : undefined"
                @input="setText(s, f, ($event.target as HTMLInputElement).value)"
              />
              <select
                v-else-if="f.kind === 'ENUM'"
                :id="fieldId(s, f)"
                v-model="s.configuration[f.key]"
                :disabled="!editor.editable"
                class="field-input"
                :class="{ invalid: fieldError(index, f) }"
              >
                <option v-if="!f.required" :value="undefined">—</option>
                <option v-for="o in f.options" :key="o" :value="o">{{ choiceLabel(o) }}</option>
              </select>
              <input
                v-else-if="f.kind === 'INTEGER'"
                :id="fieldId(s, f)"
                :value="s.configuration[f.key] ?? ''"
                :readonly="!editor.editable"
                inputmode="numeric"
                class="field-input w-28"
                :class="{ invalid: fieldError(index, f) }"
                :aria-invalid="fieldError(index, f) ? 'true' : undefined"
                @input="setNumber(s, f, ($event.target as HTMLInputElement).value)"
              />
              <label v-else-if="f.kind === 'BOOLEAN'" class="mt-5 flex items-center gap-2.5 text-sm font-semibold">
                <input :id="fieldId(s, f)" v-model="s.configuration[f.key]" type="checkbox" :disabled="!editor.editable" class="h-4 w-4 accent-primary" />
                {{ f.label }}
              </label>
              <div v-else-if="f.kind === 'ASSET'" class="flex items-center gap-3">
                <AssetThumb
                  v-if="typeof s.configuration[f.key] === 'string' && assetById.get(s.configuration[f.key] as string)"
                  :asset="assetById.get(s.configuration[f.key] as string)!"
                  height="3.5rem"
                  class="w-24 flex-none"
                />
                <span class="min-w-0 flex-1 truncate text-sm" :class="s.configuration[f.key] ? 'font-semibold' : 'text-muted-foreground'">
                  {{ (typeof s.configuration[f.key] === "string" && referenceTitle(f, s.configuration[f.key] as string)) || (s.configuration[f.key] ? "Unavailable" : "Nothing chosen") }}
                </span>
                <template v-if="editor.editable">
                  <button :id="fieldId(s, f)" type="button" class="text-xs font-bold text-primary hover:opacity-75" @click="picking = { section: s, field: f }">
                    {{ s.configuration[f.key] ? "Replace" : "Choose" }}
                  </button>
                  <button v-if="s.configuration[f.key]" type="button" class="text-xs font-bold text-destructive hover:text-primary" @click="delete s.configuration[f.key]">
                    Remove
                  </button>
                </template>
              </div>
              <select
                v-else
                :id="fieldId(s, f)"
                v-model="s.configuration[f.key]"
                :disabled="!editor.editable"
                class="field-input"
                :class="{ invalid: fieldError(index, f) }"
              >
                <option :value="undefined">{{ f.required ? "Choose…" : "Any" }}</option>
                <option v-for="o in referenceChoices(s, f)" :key="o.id" :value="o.id">{{ o.title }}</option>
              </select>

              <span v-if="fieldError(index, f)" class="text-xs font-semibold text-destructive">⚠ {{ fieldError(index, f) }}</span>
              <span v-else-if="referenceWarning(s, f)" class="text-xs font-semibold text-[#855400]">⚠ {{ referenceWarning(s, f) }}</span>
              <span v-else-if="(f.kind === 'MAP' || f.kind === 'FLOOR_PLAN' || f.kind === 'CATEGORY') && !referenceChoices(s, f).length" class="text-xs text-muted-foreground">
                None in this Project yet.
              </span>
            </div>
          </div>
        </li>
      </ol>

      <p v-if="!form.sections.length" class="px-5 py-4 text-sm text-muted-foreground">
        No sections yet. Start with a hero or a text, then add lists and maps of the Project's content.
      </p>
      <div v-if="editor.editable" class="border-t border-gray-100 px-5 py-3.5">
        <div class="mb-2 text-2xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">Add section</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="a in addable"
            :key="a.type"
            type="button"
            class="add-section"
            :disabled="!a.schema"
            :title="!a.schema ? 'Not offered by this Project\'s Template' : capabilityOff(a.schema) ? `${capabilityName(a.schema)} is off in App settings: visitors will not see it` : undefined"
            :class="{ 'opacity-50': a.schema && capabilityOff(a.schema) }"
            @click="addSection(a.type)"
          >
            + {{ nameOf(a.type) }}
          </button>
        </div>
        <p class="mt-2 text-xs text-muted-foreground">
          Greyed kinds are not offered by this Project's Template. The language switcher, search and feedback belong to
          <RouterLink :to="{ name: 'project-appearance', params: { projectId } }" class="font-semibold text-primary">App settings</RouterLink>, not to a page.
        </p>
      </div>
    </section>

    <section class="overflow-hidden rounded-lg border bg-card">
      <div class="border-b px-5 py-3.5">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">Details</h2>
      </div>
      <div class="flex flex-col gap-4 px-5 py-4">
        <div class="flex flex-col gap-1.5" data-path="layout">
          <span id="pg-layout" class="small-label">Layout</span>
          <SegmentedChoice v-model="form.layout" :options="PAGE_LAYOUTS" label="Layout" :disabled="!editor.editable" />
          <span class="text-xs text-muted-foreground">{{ PAGE_LAYOUTS.find((l) => l.value === form.layout)?.hint }}</span>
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
            :class="{ invalid: editor.fieldError('slug') }"
          />
          <span v-if="editor.fieldError('slug')" class="text-xs font-semibold text-destructive">⚠ {{ editor.fieldError("slug") }}</span>
          <span v-else class="text-xs text-muted-foreground">Used in the page's web address.</span>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-lg border bg-card" aria-labelledby="menus-heading">
      <div class="flex flex-wrap items-baseline gap-x-2.5 border-b px-5 py-3.5">
        <h2 id="menus-heading" class="text-xs font-extrabold uppercase tracking-[0.09em] text-muted-foreground">In menus</h2>
        <span class="flex-1 text-xs text-muted-foreground">Saved at once, apart from the page; labels and order in Navigation</span>
      </div>
      <div class="flex flex-wrap items-center gap-2 px-5 py-3.5">
        <button
          v-for="c in CONTEXTS"
          :key="c"
          type="button"
          class="rounded-full border px-3 py-1.5 text-2xs font-bold uppercase tracking-[0.06em] disabled:opacity-50"
          :class="itemIn(c) ? 'border-primary bg-primary text-white' : 'bg-muted text-gray-700'"
          :aria-pressed="!!itemIn(c)"
          :disabled="menuSaving || !editor.resource || editor.resource.status === 'ARCHIVED'"
          @click="toggleMenu(c)"
        >
          {{ itemIn(c) ? "✓ " : "+ " }}{{ NAVIGATION_NAMES[c] }}
        </button>
        <RouterLink :to="{ name: 'navigation', params: { projectId } }" class="ml-auto text-xs font-bold text-primary">Open Navigation</RouterLink>
      </div>
      <p v-if="editor.resource?.status === 'DRAFT' && (itemIn('PRIMARY') || itemIn('FOOTER'))" class="px-5 pb-3.5 text-xs text-[#855400]">
        Visitors see the menu item once the page is active.
      </p>
    </section>
  </EditorShell>

  <AssetPickerDialog
    v-if="picking"
    :project-id="projectId"
    :title="`Choose: ${picking.field.label}`"
    :assets="assets"
    :accept="(picking.field.assetTypes ?? ['IMAGE']) as AssetType[]"
    :default-language="defaultLanguage"
    @close="picking = null"
    @pick="pickAsset"
    @uploaded="onUploaded"
  />
</template>

<style scoped>
.icon-button {
  display: inline-flex;
  height: 1.625rem;
  width: 1.625rem;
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
.add-section {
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
.add-section:hover:not(:disabled) {
  border-color: hsl(var(--primary) / 0.4);
  color: hsl(var(--primary));
}
.add-section:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
