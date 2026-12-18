/*
 * The named font pairs of App settings → Appearance → Typography (`04` §9: "The CMS offers them as named pairs, for
 * example Editorial serif or Technical, but stores the two columns"). Names, fonts, and descriptions are the
 * prototype's (`iGuide CMS.html`, Fine-tune this style). A pair is offered only when the Project's Template allows
 * both of its fonts; a stored combination that matches no pair is shown as a pair of its own.
 */

export interface FontPair {
  key: string;
  name: string;
  headingFont: string;
  bodyFont: string;
  description: string;
}

export const FONT_PAIRS: FontPair[] = [
  { key: "neutral-sans", name: "Neutral sans", headingFont: "ARCHIVO", bodyFont: "ARCHIVO", description: "Quiet and modern. Safe for any Template." },
  { key: "editorial-serif", name: "Editorial serif", headingFont: "SPECTRAL", bodyFont: "ARCHIVO", description: "Serif titles over a sans interface. Suits collections." },
  { key: "condensed-display", name: "Condensed display", headingFont: "BARLOW_CONDENSED", bodyFont: "BARLOW", description: "Loud titles, legible in sunlight. Suits outdoor sites." },
  { key: "technical", name: "Technical", headingFont: "SPACE_GROTESK", bodyFont: "IBM_PLEX_SANS", description: "Tight display with a neutral body. Suits archives and tours." },
  { key: "warm-serif", name: "Warm serif", headingFont: "NEWSREADER", bodyFont: "LIBRE_FRANKLIN", description: "Reading serif for long text, strong sans for chrome." },
  { key: "monospaced", name: "Monospaced", headingFont: "IBM_PLEX_MONO", bodyFont: "IBM_PLEX_SANS", description: "Catalogue numbers read as data. Suits photo and plate archives." },
  { key: "industrial", name: "Industrial", headingFont: "SAIRA_CONDENSED", bodyFont: "ARCHIVO", description: "Compressed caps over a workhorse sans. Suits works and factories." },
  { key: "geometric", name: "Geometric", headingFont: "SORA", bodyFont: "SORA", description: "One geometric family throughout. Suits geoparks and nature trails." },
  { key: "expressive", name: "Expressive", headingFont: "SYNE", bodyFont: "ARCHIVO", description: "Display with attitude. Suits festivals and night programmes." },
  { key: "rounded-friendly", name: "Rounded friendly", headingFont: "BALOO_2", bodyFont: "BARLOW", description: "Soft and legible for children and families." },
];

/** The pairs a Template allows, plus the current combination when it is none of them. */
export function offeredPairs(allowed: { headingFont: string[]; bodyFont: string[] }, current: { headingFont: string; bodyFont: string }): FontPair[] {
  const pairs = FONT_PAIRS.filter((p) => allowed.headingFont.includes(p.headingFont) && allowed.bodyFont.includes(p.bodyFont));
  if (!pairs.some((p) => p.headingFont === current.headingFont && p.bodyFont === current.bodyFont)) {
    pairs.unshift({ key: "current", name: "Current pair", headingFont: current.headingFont, bodyFont: current.bodyFont, description: "The pairing this Project uses now." });
  }
  return pairs;
}

/** The name of a combination: its pair's, or "Custom pair". */
export function pairName(headingFont: string, bodyFont: string): string {
  return FONT_PAIRS.find((p) => p.headingFont === headingFont && p.bodyFont === bodyFont)?.name ?? "Custom pair";
}
