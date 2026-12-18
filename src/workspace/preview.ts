import type { Bounds, CanvasMarker } from "@/components/map/GeoMapCanvas.vue";
import type { VisitorMapCategory, VisitorMapItem } from "@/components/map/VisitorMap.vue";
import type { Asset, AssetUsage, MediaBinding } from "@/platform/assets";
import type { GuideBlock } from "@/platform/guides";
import type { ProjectLanguage } from "@/platform/languages";
import { previewStrings } from "@/components/preview/strings";

/*
 * The model of the editors' "Preview" panel (`12` §3, Resource editors). A stand-in until the web runtime
 * can be embedded (DECISIONS.md D-014): each editor describes its Resource as blocks, from the live form,
 * and `ResourcePreview.vue` draws them in a visitor shell.
 */

/**
 * A text as the visitor would read it. A language without the value shows the default-language value, as
 * the manifest fills it (`11` §3), and is marked missing; null when no language has a value.
 */
export type PreviewText = { text: string; missing: boolean } | null;

export interface PreviewImage {
  url: string;
  alt: string;
  /** The caption in the language, else the title: under a photo on the region's photos page (D-138). */
  caption?: string;
}

export type StoryNode =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string; level?: 2 | 3 }
  | { type: "image"; image: PreviewImage | null };

/** A Resource another screen of the preview app opens. */
export interface PreviewTarget {
  type: "PLACE" | "POI" | "ROUTE" | "GUIDE" | "EVENT";
  id: string;
}

/**
 * An entry of the Project's menu as the stand-in visitor app draws it (`03` §13, D-055): a label already resolved for
 * the previewed language, what it opens (none for a heading), and the entries under it.
 */
export interface PreviewMenuItem {
  key: string;
  label: string;
  target: PreviewTarget | null;
  children: PreviewMenuItem[];
}

export interface PreviewListItem {
  title: string;
  subtitle?: string;
  muted?: boolean;
  /** Opens that Resource when the preview is navigable. */
  target?: PreviewTarget;
}

/** One stop of a Route as the route screen draws it: on the map, and as a card in stop order (D-095). */
export interface PreviewRouteStop {
  number: number;
  title: string;
  /** The Route's own words for this stop (its stop description), in the previewed language only. */
  note?: string;
  /** The point of interest's summary, else its description, with the default-language fallback marked missing. */
  text: PreviewText;
  image: PreviewImage | null;
  lat: number | null;
  lng: number | null;
  target?: PreviewTarget;
  muted?: boolean;
}

export type FactIcon = "outdoor" | "indoor" | "distance" | "stops" | "duration" | "difficulty" | "mode" | "loop";

export type PreviewBlock =
  | { type: "hero"; image: PreviewImage }
  | { type: "text"; heading?: string; value: PreviewText; label: string }
  /** `icon` draws the fact as an icon chip, as the route screen does (D-101). */
  | { type: "facts"; items: { label: string; value: string; icon?: FactIcon }[] }
  | { type: "list"; heading: string; items: PreviewListItem[] }
  /** `missing`: the previewed language has none of it, so the default language shows. */
  | { type: "story"; nodes: StoryNode[]; missing?: boolean }
  /** One Guide REFERENCE block: its target as a card, with its caption. */
  | { type: "reference"; item: PreviewListItem; captionMissing?: boolean }
  | { type: "gallery"; images: PreviewImage[] }
  | { type: "audio" | "video"; heading: string; url: string }
  | { type: "link"; label: string; url: string }
  /** A Route's stops: a map with numbered pins joined in order, then one card per stop, stepped through (D-095). */
  | { type: "route"; stops: PreviewRouteStop[]; loop: boolean; indoor: boolean }
  /**
   * A map as the visitor map draws it (D-086). `items` lists what it shows; without them the markers stand in, as on
   * the Place editor, which has no points of interest or routes loaded.
   */
  | {
      type: "map";
      view: { lat: number; lng: number; zoom: number };
      bounds: Bounds | null;
      markers: CanvasMarker[];
      /** The saved map, so the preview can list its points of interest and routes from saved content. */
      mapId?: string;
      name?: string;
      items?: VisitorMapItem[];
      filterEnabled?: boolean;
      categories?: VisitorMapCategory[];
    };

export interface PreviewModel {
  kindLabel: string;
  /** Set on a Place's screen, so a style can draw the region home with what the Place holds (D-138). */
  placeId?: string;
  /** Set on a Route's screen, for the route page of the same styles (D-140). */
  routeId?: string;
  /**
   * Set on an Event's screen, for the event page of the network styles (D-143): its dates as times and where it is
   * held. From the editor's live form or the saved Event.
   */
  event?: {
    occurrences: { startsAt: string; endsAt: string | null; status: string }[];
    placeId: string | null;
    poiId: string | null;
    routeId: string | null;
  };
  /** Set on a point of interest's screen, for the Aegean point-of-interest page (D-145). */
  poi?: { placeId: string | null; categoryId: string | null; lat: number | null; lng: number | null };
  /** What the screen shows, so the kiosk's page of it can draw its map (D-141). */
  target?: PreviewTarget;
  /** The previewed language, and the name the "missing" markers use. */
  language: ProjectLanguage | null;
  /** The default language's name, which a missing text falls back to. */
  fallbackName: string | null;
  title: PreviewText;
  blocks: PreviewBlock[];
}

/** The previewed language and the default one, for resolving texts. */
export interface PreviewLanguages {
  active: string | null;
  fallback: string | null;
}

/** The languages part of a model, and the codes the text helpers take. */
export function previewLanguages(languages: ProjectLanguage[], active: string | null, defaultLanguage: string | null) {
  return {
    language: languages.find((l) => l.languageCode === active) ?? null,
    fallbackName: languages.find((l) => l.languageCode === defaultLanguage)?.displayName ?? null,
    codes: { active, fallback: defaultLanguage } as PreviewLanguages,
  };
}

/** The value of `key` in the previewed language, else the default language's, marked missing. */
export function textIn<K extends string>(
  translations: Record<string, Partial<Record<K, string | null>>>,
  key: K,
  { active, fallback }: PreviewLanguages,
): PreviewText {
  const own = active ? translations[active]?.[key]?.trim() : "";
  if (own) return { text: own, missing: false };
  const other = fallback ? translations[fallback]?.[key]?.trim() : "";
  return other ? { text: other, missing: true } : null;
}

const imageOf = (asset: Asset, language: string | null): PreviewImage => ({
  url: asset.url,
  alt: (language && asset.translations[language]?.alternativeText) || "",
  caption: (language && (asset.translations[language]?.caption || asset.translations[language]?.title)) || undefined,
});

/**
 * The Assets bound for `usage`, in order: for the previewed language, its own binding, else the binding for
 * every language (`11` §3).
 */
export function mediaFor(
  media: MediaBinding[],
  assets: Asset[],
  usage: AssetUsage,
  { active }: PreviewLanguages,
): Asset[] {
  const bound = media.filter((m) => m.usage === usage);
  const own = bound.filter((m) => m.languageCode && m.languageCode === active);
  const chosen = own.length ? own : bound.filter((m) => !m.languageCode);
  return chosen.flatMap((m) => assets.filter((a) => a.id === m.assetId));
}

/** The usual media blocks: the hero image first, the others after the texts. */
export function heroBlock(media: MediaBinding[], assets: Asset[], langs: PreviewLanguages): PreviewBlock[] {
  const hero = mediaFor(media, assets, "HERO_IMAGE", langs)[0];
  return hero ? [{ type: "hero", image: imageOf(hero, langs.active) }] : [];
}

export function mediaBlocks(media: MediaBinding[], assets: Asset[], langs: PreviewLanguages): PreviewBlock[] {
  const blocks: PreviewBlock[] = [];
  const audio = mediaFor(media, assets, "AUDIO_NARRATION", langs)[0];
  if (audio) blocks.push({ type: "audio", heading: "Audio narration", url: audio.url });
  const video = mediaFor(media, assets, "VIDEO", langs)[0];
  if (video) blocks.push({ type: "video", heading: "Video", url: video.url });
  const gallery = mediaFor(media, assets, "GALLERY_IMAGE", langs);
  if (gallery.length) blocks.push({ type: "gallery", images: gallery.map((a) => imageOf(a, langs.active)) });
  return blocks;
}

export function storyImage(assets: Asset[], assetId: string, langs: PreviewLanguages): PreviewImage | null {
  const asset = assets.find((a) => a.id === assetId);
  return asset ? imageOf(asset, langs.active) : null;
}

/**
 * A Guide's blocks in the order written (`12` §3 Guide): each TEXT block's rich text in the previewed language,
 * falling back to the default language and marked missing; each REFERENCE block as a card of its target with its
 * caption. `reference` names a target, or returns null for one the preview cannot show.
 */
export function guideStoryBlocks(
  blocks: GuideBlock[],
  assets: Asset[],
  langs: PreviewLanguages,
  reference: (block: GuideBlock) => PreviewListItem | null,
): PreviewBlock[] {
  const result: PreviewBlock[] = [];
  for (const block of blocks) {
    if (block.blockType === "TEXT") {
      const own = langs.active ? block.translations[langs.active]?.text?.blocks ?? [] : [];
      const fallback = langs.fallback ? block.translations[langs.fallback]?.text?.blocks ?? [] : [];
      const nodes = (own.length ? own : fallback).flatMap((b): StoryNode[] => {
        if (b.type === "image") return [{ type: "image", image: storyImage(assets, b.assetId, langs) }];
        if (!b.text.trim()) return [];
        return [b.type === "heading" ? { type: "heading", text: b.text.trim(), level: b.level } : { type: "paragraph", text: b.text.trim() }];
      });
      if (nodes.length) result.push({ type: "story", nodes, missing: !own.length });
      continue;
    }
    const item = reference(block);
    if (!item) continue;
    const own = langs.active ? block.translations[langs.active]?.caption?.trim() : undefined;
    const fallback = langs.fallback ? block.translations[langs.fallback]?.caption?.trim() : undefined;
    result.push({ type: "reference", item: { ...item, subtitle: own || fallback || item.subtitle }, captionMissing: !own && !!fallback });
  }
  return result;
}

/** Text blocks for the given keys, with the labels the editor shows; values in no language are left out. */
export function textBlocks<K extends string>(
  translations: Record<string, Partial<Record<K, string | null>>>,
  fields: { key: K; label: string; heading?: string }[],
  langs: PreviewLanguages,
): PreviewBlock[] {
  return fields.flatMap(({ key, label, heading }) => {
    const value = textIn(translations, key, langs);
    return value ? [{ type: "text" as const, heading, value, label }] : [];
  });
}

/** What a route stop needs from its point of interest; the editors' live form and the saved content both have it. */
export interface RouteStopSource {
  title: string;
  note?: string;
  poi:
    | {
        id: string;
        latitude: number | null;
        longitude: number | null;
        translations: Record<string, { summary?: string | null; description?: string | null }>;
        media: MediaBinding[];
      }
    | undefined;
  /** Whether the stop's point of interest opens in the preview (it is visible to visitors). */
  navigable: boolean;
}

/** The route block of D-095: each stop with its point of interest's image, text, and coordinates. */
export function routeBlock(stops: RouteStopSource[], assets: Asset[], langs: PreviewLanguages, loop: boolean, indoor: boolean): PreviewBlock {
  return {
    type: "route",
    loop,
    indoor,
    stops: stops.map((s, i) => {
      const poi = s.poi;
      const hero = poi ? mediaFor(poi.media, assets, "HERO_IMAGE", langs)[0] ?? mediaFor(poi.media, assets, "GALLERY_IMAGE", langs)[0] : undefined;
      const translations = poi?.translations ?? {};
      return {
        number: i + 1,
        title: s.title,
        note: s.note?.trim() || undefined,
        text: textIn(translations, "summary", langs) ?? textIn(translations, "description", langs),
        image: hero ? imageOf(hero, langs.active) : null,
        lat: poi?.latitude ?? null,
        lng: poi?.longitude ?? null,
        target: poi && s.navigable ? { type: "POI" as const, id: poi.id } : undefined,
        muted: !poi || !s.navigable,
      };
    }),
  };
}

/** What the route screen's chips show (D-101). */
export interface RouteFactsInput {
  type: "INDOOR" | "OUTDOOR";
  distanceMeters: number | null;
  durationMinutes: number | null;
  difficulty: "EASY" | "MODERATE" | "DEMANDING" | null;
  mode: "WALKING" | "HIKING" | "BIKING" | "CAR" | "SAILING" | null;
  loop: boolean;
  stops: number;
}

/** The route screen's chips in the previewed language: type, distance, stops, then duration, difficulty, mode. */
export function routeFacts(r: RouteFactsInput, languageCode: string | null): PreviewBlock {
  const t = previewStrings(languageCode);
  const km = r.distanceMeters
    ? new Intl.NumberFormat(languageCode === "el" ? "el" : "en", { maximumFractionDigits: 1 }).format(r.distanceMeters / 1000)
    : null;
  const items: { label: string; value: string; icon: FactIcon }[] = [
    { label: "", value: t.routeType[r.type], icon: r.type === "INDOOR" ? "indoor" : "outdoor" },
    ...(km && r.type !== "INDOOR" ? [{ label: "", value: `${km} ${t.km}`, icon: "distance" as const }] : []),
    ...(r.stops ? [{ label: "", value: t.stopsCount(r.stops), icon: "stops" as const }] : []),
    ...(r.durationMinutes ? [{ label: "", value: t.duration(r.durationMinutes), icon: "duration" as const }] : []),
    // Indoors there is no difficulty, travel mode, or distance (D-109).
    ...(r.difficulty && r.type !== "INDOOR" ? [{ label: "", value: t.difficulty[r.difficulty], icon: "difficulty" as const }] : []),
    ...(r.mode && r.type !== "INDOOR" ? [{ label: "", value: t.mode[r.mode], icon: "mode" as const }] : []),
    ...(r.loop ? [{ label: "", value: t.loop, icon: "loop" as const }] : []),
  ];
  return { type: "facts", items };
}
