/*
 * How a style preset's corner and spacing scales look in the CMS's small previews (`04` §9). The visitor app has its
 * own sizes; these only need to tell the presets apart.
 */
import type { StylePreset } from "@/platform/templates";

export const RADIUS: Record<string, { card: string; button: string; label: string }> = {
  SHARP: { card: "0px", button: "2px", label: "Square" },
  SOFT: { card: "6px", button: "6px", label: "Soft" },
  ROUND: { card: "12px", button: "999px", label: "Round" },
};

export const DENSITY: Record<string, { pad: string; gap: string; label: string }> = {
  COMPACT: { pad: "4px 7px", gap: "4px", label: "Compact" },
  REGULAR: { pad: "6px 8px", gap: "5px", label: "Regular" },
  SPACIOUS: { pad: "8px 9px", gap: "6px", label: "Spacious" },
};

export const cornersLabel = (p: StylePreset) => `${RADIUS[p.cornerRadius]?.label ?? p.cornerRadius} corners`;
export const spacingLabel = (p: StylePreset) => `${DENSITY[p.density]?.label ?? p.density} spacing`;
