/*
 * What each style preset is for, in the author's words (D-116), from the owner's "Template Range" design board: the
 * kind of place it suits and one sentence on why. The presets themselves (fonts, colours, shapes) come from the
 * backend; it carries only a short description, so this guide lives here until the presets carry it (GAPS.md G-040).
 */

export type StyleGroup = "MUSEUM" | "OUTDOOR" | "NETWORK" | "EVENTS";

/** `short` names the filter chip in Create a Project step 2. */
export const STYLE_GROUPS: { key: StyleGroup; label: string; short: string; hint: string }[] = [
  { key: "MUSEUM", label: "Museums and collections", short: "Museums", hint: "Indoors: galleries, archives, industrial halls" },
  { key: "OUTDOOR", label: "Outdoor sites and trails", short: "Outdoor", hint: "Archaeological sites, geoparks, city walks, family trails" },
  { key: "NETWORK", label: "Several sites in one app", short: "Several sites", hint: "A network of places, each with its own content" },
  { key: "EVENTS", label: "Festivals and events", short: "Festivals", hint: "Content organised by time rather than place" },
];

export interface StyleGuide {
  group: StyleGroup;
  /** One line: the place it suits. */
  bestFor: string;
  /** Why it suits it, in a sentence. */
  why: string;
}

export const STYLE_GUIDE: Record<string, StyleGuide> = {
  "gallery-house": {
    group: "MUSEUM",
    bestFor: "A museum or gallery with rooms and objects",
    why: "Calm editorial type; visitors scan an object's label and its story opens, on the web, a lobby kiosk and the phone.",
  },
  "plate-and-negative": {
    group: "MUSEUM",
    bestFor: "An archive or catalogue people search",
    why: "Plain, technical type where accession numbers and dates matter; built for searching, not touring.",
  },
  "foundry-works": {
    group: "MUSEUM",
    bestFor: "Industrial heritage: machines, film and guided shifts",
    why: "Condensed, high-contrast type that reads in dim halls; video and guided visits come first.",
  },
  "quarry-trail": {
    group: "OUTDOOR",
    bestFor: "An open archaeological site or trail",
    why: "Condensed type sized up for sunlight, sharp shapes and wide spacing; the map and the stops lead.",
  },
  "caldera-geopark": {
    group: "OUTDOOR",
    bestFor: "A large natural park, used offline",
    why: "Clear interface type with a reading serif for geology and species notes; the map is the centre.",
  },
  "street-notes": {
    group: "OUTDOOR",
    bestFor: "A city walk with audio",
    why: "Dense, high-contrast and technical; one route, played stop after stop with headphones.",
  },
  "little-digs": {
    group: "OUTDOOR",
    bestFor: "A family trail for children",
    why: "Round, friendly type set larger than usual; every stop is a small task to complete.",
  },
  "aegean-network": {
    group: "NETWORK",
    bestFor: "Many sites across a region, in one app",
    why: "A reading serif for place names with a neutral interface; visitors pick where they are first.",
  },
  "six-nights": {
    group: "EVENTS",
    bestFor: "A festival or season of events",
    why: "Bold display type on dark; what is on tonight comes before anything else.",
  },
};

/** The groups that fit a Template, by its key, first; the others after. */
export function groupsForTemplate(templateKey: string | null | undefined): StyleGroup[] {
  const first: StyleGroup[] = templateKey?.startsWith("museum")
    ? ["MUSEUM"]
    : templateKey?.startsWith("outdoor")
      ? ["OUTDOOR"]
      : templateKey?.startsWith("multi-region")
        ? ["NETWORK"]
        : [];
  return [...first, ...STYLE_GROUPS.map((g) => g.key).filter((g) => !first.includes(g))];
}
