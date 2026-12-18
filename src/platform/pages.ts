import { ApiError, apiRequest, completeSave } from "./api";
import type { ResourceStatus } from "./places";
import type { ResourceReference } from "./references";

/*
 * Pages built from flat sections (iGuide spec 03 section 12, 07 section 14, 12 section 3 Page builder; backend D-049).
 * A section's settings are checked against its schema, which the platform owns and the Project's Template limits
 * through `allowedComponentTypes`; `GET /templates/{id}` answers the schemas (`componentSchemas`), from which the Page
 * builder draws its forms. Texts visitors read are `translatable` fields, stored per language; the rest are settings.
 * A DRAFT saves its sections through `.../pages/{id}/components` (delete, update, create, then `:order`); an ACTIVE
 * Page sends them as one ordered list in its working copy. Errors come back at `components[i]…`. The types are
 * hand-written until the generated client exists (GAPS.md G-001).
 */

export type PageLayout = "STANDARD" | "WIDE" | "FULL_BLEED";

export const PAGE_LAYOUTS: { value: PageLayout; label: string; hint: string }[] = [
  { value: "STANDARD", label: "Standard", hint: "A reading column" },
  { value: "WIDE", label: "Wide", hint: "Uses more of a large screen" },
  { value: "FULL_BLEED", label: "Full bleed", hint: "Images and maps reach the edges" },
];

export type ComponentType =
  | "HERO"
  | "TEXT"
  | "IMAGE"
  | "VIDEO"
  | "AUDIO"
  | "MODEL_VIEWER"
  | "POI_LIST"
  | "ROUTE_LIST"
  | "GUIDE_LIST"
  | "EVENT_LIST"
  | "MAP"
  | "FLOOR_PLAN"
  | "CATEGORY_NAVIGATION";

/** Every type in the platform's order, for the types a Template does not offer, which are listed greyed. */
export const COMPONENT_TYPES: ComponentType[] = [
  "HERO",
  "TEXT",
  "IMAGE",
  "VIDEO",
  "AUDIO",
  "MODEL_VIEWER",
  "POI_LIST",
  "ROUTE_LIST",
  "GUIDE_LIST",
  "EVENT_LIST",
  "MAP",
  "FLOOR_PLAN",
  "CATEGORY_NAVIGATION",
];

export type FieldKind = "TEXT" | "LONG_TEXT" | "ENUM" | "INTEGER" | "BOOLEAN" | "ASSET" | "MAP" | "FLOOR_PLAN" | "CATEGORY";

export interface SchemaField {
  key: string;
  label: string;
  kind: FieldKind;
  /** Text visitors read, written per language; otherwise a setting shared by all languages. */
  translatable: boolean;
  /** Needed before the Page can be activated; a DRAFT may lack it. */
  required: boolean;
  options?: string[];
  min?: number;
  max?: number;
  assetTypes?: string[];
  defaultValue?: unknown;
}

export interface ComponentSchema {
  type: ComponentType;
  name: string;
  /** The capability visitors need to see the section, or null. */
  capability: string | null;
  fields: SchemaField[];
}

/** One section. `id` is null until it is saved; texts are by language, then by field key. */
export interface PageSection {
  id: string | null;
  componentType: ComponentType;
  configuration: Record<string, unknown>;
  translations: Record<string, Record<string, string>>;
}

export interface CmsPage {
  id: string;
  projectId: string;
  slug: string;
  pageType: "STANDARD";
  status: ResourceStatus;
  layout: PageLayout;
  sortOrder: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  hasWorkingCopy: boolean;
  workingCopyUpdatedAt: string | null;
  translations: Record<string, { title: string | null }>;
  components: PageSection[];
}

export interface UpdatePageInput {
  version: number;
  slug: string;
  layout: PageLayout;
  translations: Record<string, { title: string | null }>;
  components: PageSection[];
}

interface ComponentResponse extends Omit<PageSection, "id"> {
  id: string;
  sortOrder: number;
}

type PageResponse = Omit<CmsPage, "components"> & { components: ComponentResponse[] };

interface ListPage<T> {
  content: T[];
  totalPages: number;
}

const base = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/pages`;
const componentsPath = (projectId: string, pageId: string) => `${base(projectId)}/${encodeURIComponent(pageId)}/components`;

function toPage({ components, ...rest }: PageResponse): CmsPage {
  return {
    ...rest,
    components: [...components]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ id: c.id, componentType: c.componentType, configuration: c.configuration ?? {}, translations: c.translations ?? {} })),
  };
}

/** A section's errors from its own request, reported where the form shows them: `components[i].…`. */
function atSection(e: unknown, index: number): unknown {
  if (!(e instanceof ApiError)) return e;
  const prefix = (path: string) => (path ? `components[${index}].${path}` : `components[${index}]`);
  const details = e.fieldErrors.map((f) => `${prefix(f.path)}: ${f.message}`);
  const fieldErrors = e.fieldErrors.map((f) => ({ ...f, path: prefix(f.path) }));
  return new ApiError(e.status, e.code, e.message, e.requestId, details, e.body, fieldErrors);
}

/** Settings without empty values: the backend drops them anyway, and refuses a blank where a kind is expected. */
function cleanConfiguration(configuration: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(configuration).filter(([, v]) => v !== null && v !== undefined && v !== ""));
}

/** Every language the section carries, blank texts left out; an empty language clears that language's texts. */
function cleanTexts(translations: Record<string, Record<string, string>>): Record<string, Record<string, string>> {
  return Object.fromEntries(
    Object.entries(translations).map(([code, texts]) => [code, Object.fromEntries(Object.entries(texts).filter(([, v]) => v.trim()))]),
  );
}

const sectionBody = (s: PageSection) => ({
  componentType: s.componentType,
  configuration: cleanConfiguration(s.configuration),
  translations: cleanTexts(s.translations),
});

/** Every Page of the Project, in order: the backend serves at most 200 per page. */
export async function listPages(projectId: string, signal?: AbortSignal): Promise<CmsPage[]> {
  const pages: CmsPage[] = [];
  for (let page = 0; ; page++) {
    const result = await apiRequest<ListPage<PageResponse>>(`${base(projectId)}?size=200&page=${page}`, { signal });
    pages.push(...result.content.map(toPage));
    if (page + 1 >= result.totalPages) return pages;
  }
}

export async function fetchPage(projectId: string, pageId: string): Promise<CmsPage> {
  return toPage(await apiRequest<PageResponse>(`${base(projectId)}/${encodeURIComponent(pageId)}`));
}

export async function createPage(projectId: string, input: { title: string; slug: string; layout?: PageLayout }): Promise<CmsPage> {
  return toPage(await apiRequest<PageResponse>(base(projectId), { method: "POST", body: input }));
}

/**
 * Saves a DRAFT Page's own fields, then its sections as listed: removed ones are deleted, kept ones updated, new ones
 * created, and the order set with every id.
 */
export async function updatePage(projectId: string, pageId: string, input: UpdatePageInput): Promise<CmsPage> {
  const saved = await apiRequest<PageResponse>(`${base(projectId)}/${encodeURIComponent(pageId)}`, {
    method: "PUT",
    body: { version: input.version, slug: input.slug, layout: input.layout, translations: input.translations },
  });
  return completeSave(async () => {
    const path = componentsPath(projectId, pageId);
    const existing = new Set(saved.components.map((c) => c.id));
    const kept = new Set(input.components.flatMap((c) => (c.id && existing.has(c.id) ? [c.id] : [])));
    for (const stale of saved.components.filter((c) => !kept.has(c.id))) {
      await apiRequest(`${path}/${encodeURIComponent(stale.id)}`, { method: "DELETE" });
    }
    const order: string[] = [];
    for (const [i, section] of input.components.entries()) {
      try {
        if (section.id && kept.has(section.id)) {
          await apiRequest(`${path}/${encodeURIComponent(section.id)}`, { method: "PUT", body: sectionBody(section) });
          order.push(section.id);
        } else {
          order.push((await apiRequest<ComponentResponse>(path, { method: "POST", body: sectionBody(section) })).id);
        }
      } catch (e) {
        throw atSection(e, i);
      }
    }
    const after = await apiRequest<ComponentResponse[]>(path);
    const current = [...after].sort((a, b) => a.sortOrder - b.sortOrder).map((c) => c.id);
    if (current.join() !== order.join()) {
      await apiRequest(`${path}:order`, { method: "PUT", body: { ids: order } });
    }
  }, () => fetchPage(projectId, pageId));
}

/** The working-copy payload of an ACTIVE Page: the update body without `version`, and every section in order. */
export function pageWorkingCopyPayload(input: Omit<UpdatePageInput, "version">): Record<string, unknown> {
  return {
    slug: input.slug,
    layout: input.layout,
    translations: input.translations,
    components: input.components.map((s) => ({ id: s.id, ...sectionBody(s) })),
  };
}

/** A Page as the backend renders a working copy or an apply. */
export const pageFromResponse = (raw: unknown): CmsPage => toPage(raw as PageResponse);

export async function changePageStatus(projectId: string, pageId: string, targetStatus: ResourceStatus, version: number): Promise<CmsPage> {
  return toPage(
    await apiRequest<PageResponse>(`${base(projectId)}/${encodeURIComponent(pageId)}/status`, { method: "POST", body: { targetStatus, version } }),
  );
}

/** The menu items that open the Page; non-empty blocks deactivation and archival. */
export function fetchPageReferences(projectId: string, pageId: string): Promise<ResourceReference[]> {
  return apiRequest<ResourceReference[]>(`${base(projectId)}/${encodeURIComponent(pageId)}/references`);
}

export function pageTitle(page: Pick<CmsPage, "translations" | "slug">, defaultLanguage: string | null): string {
  return (defaultLanguage ? page.translations[defaultLanguage]?.title?.trim() : undefined) || page.slug;
}

/** The section's required values it lacks: setting keys, and text keys missing in `languageCode`. */
export function missingValues(schema: ComponentSchema | undefined, section: PageSection, languageCode: string | null): string[] {
  if (!schema) return [];
  return schema.fields
    .filter((f) => f.required)
    .filter((f) =>
      f.translatable
        ? !languageCode || !(section.translations[languageCode]?.[f.key] ?? "").trim()
        : section.configuration[f.key] === undefined || section.configuration[f.key] === null || section.configuration[f.key] === "",
    )
    .map((f) => f.key);
}

/** Title plus every text a section has in the default language count towards a language's completeness. */
export function pageCompleteness(page: CmsPage, languageCode: string, defaultLanguage: string | null): "complete" | "partial" | "missing" {
  let total = 1;
  let filled = page.translations[languageCode]?.title?.trim() ? 1 : 0;
  for (const s of page.components) {
    const source = (defaultLanguage && s.translations[defaultLanguage]) || {};
    for (const key of Object.keys(source).filter((k) => source[k]?.trim())) {
      total++;
      if (s.translations[languageCode]?.[key]?.trim()) filled++;
    }
  }
  if (filled === 0) return "missing";
  return filled === total ? "complete" : "partial";
}
