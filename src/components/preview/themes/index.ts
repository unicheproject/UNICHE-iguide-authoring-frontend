/*
 * The theme designs of the stand-in visitor app (D-145). A style with a design of its own has its screens in
 * `themes/<design>/`; any other style shows the generic preview (`PreviewApp`, `ResourceContent`). The registry keys
 * on the style key, which a fine-tuned preset keeps.
 *
 * - aegean: Aegean Network, a network of places (owner designs: region home, lists, map, route and walk, event,
 *   point of interest, and the kiosk; D-138, D-140 to D-145).
 * - gallery: Gallery House, a museum of rooms and objects (owner design: the phone home, D-149).
 */
export type ThemeDesign = "aegean" | "gallery";

const DESIGNS: Record<string, ThemeDesign> = {
  "aegean-network": "aegean",
  "gallery-house": "gallery",
};

/** The design a style has its own screens in, or null for the generic preview. */
export function designOf(styleKey: string | null | undefined): ThemeDesign | null {
  return (styleKey && DESIGNS[styleKey]) || null;
}
