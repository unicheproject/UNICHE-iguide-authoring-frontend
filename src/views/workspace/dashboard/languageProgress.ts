import type { ProjectLanguage } from "@/platform/languages";
import { itemProgress, type TranslationItem } from "@/workspace/translationCatalog";

/** One language's share of the counted text fields that are written (D-070), default language first. */
export interface LanguageProgress {
  language: ProjectLanguage;
  /** The language's English name ("Greek"), for sentences; the display name stays the language's own. */
  englishName: string;
  percent: number;
}

const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "language" }) : null;

export function englishName(language: ProjectLanguage): string {
  try {
    return names?.of(language.languageCode) ?? language.displayName;
  } catch {
    return language.displayName;
  }
}

export function languageProgress(languages: ProjectLanguage[], items: TranslationItem[]): LanguageProgress[] {
  if (!items.length) return [];
  return [...languages]
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.sortOrder - b.sortOrder)
    .map((language) => {
      let filled = 0;
      let all = 0;
      for (const item of items) {
        const p = itemProgress(item, language.languageCode);
        filled += p.filled;
        all += p.total;
      }
      return { language, englishName: englishName(language), percent: all ? Math.floor((filled / all) * 100) : 0 };
    });
}
