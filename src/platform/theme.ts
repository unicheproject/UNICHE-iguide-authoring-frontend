import { apiRequest } from "./api";
import type { CornerRadius, Density } from "./templates";

/*
 * The Project's theme (`04` §9–11, `12` §3 App settings → Appearance; backend D-040): the typed style values, the
 * style preset they came from, the logos, and the app shell. Hand-written until the generated client exists
 * (GAPS.md G-001). A Project that is not initialized has none (`409 PROJECT_NOT_INITIALIZED`).
 */

export interface StyleValues {
  headingFont: string;
  bodyFont: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  cornerRadius: CornerRadius;
  density: Density;
}

export interface ProjectTheme extends Partial<Record<keyof StyleValues, string | null>> {
  stylePresetKey: string | null;
  /** True when an effective value differs from the preset's: the style is then Custom. */
  stylePresetModified: boolean;
  logoAssetId: string | null;
  compactLogoAssetId: string | null;
  faviconAssetId: string | null;
  splashAssetId: string | null;
  /** `brandWordmark` (free text, null for the Project name) and the Template's shell options. */
  shell: Record<string, string | null> | null;
  /** The stored values over the Template's defaults: what visitors see. */
  effective: StyleValues;
  contrast: {
    textOnBackground: number | null;
    primaryOnBackground: number | null;
    secondaryOnBackground: number | null;
    passes: boolean;
  };
  version: number;
  updatedAt: string;
}

export interface ThemeInput extends Partial<Record<keyof StyleValues, string | null>> {
  stylePresetKey: string | null;
  logoAssetId: string | null;
  compactLogoAssetId: string | null;
  faviconAssetId: string | null;
  splashAssetId: string | null;
  shell: Record<string, string | null>;
  version: number;
}

const path = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/theme`;

export function fetchProjectTheme(projectId: string, signal?: AbortSignal): Promise<ProjectTheme> {
  return apiRequest<ProjectTheme>(path(projectId), { signal });
}

/**
 * Replaces the whole theme: a style value sent as null takes the Template default, a shell key left out too. Field
 * errors name the value (`primaryColor`, `shell.search`, `logoAssetId`); contrast below 4.5:1 or 3:1 is rejected.
 */
export function updateProjectTheme(projectId: string, input: ThemeInput): Promise<ProjectTheme> {
  return apiRequest<ProjectTheme>(path(projectId), { method: "PUT", body: input });
}
