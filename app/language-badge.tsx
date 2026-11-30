import type { Language } from "../lib/directory";
import { isNonEnglishLanguage, languageColor } from "../lib/language-colors";

export function LanguageBadge({ language, subCongregation }: { language: Language; subCongregation?: boolean }) {
  if (!isNonEnglishLanguage(language)) return null;
  return <span className="chip language-badge" data-language-color={languageColor(language)}>
    {language.name}{subCongregation && " sub-congregation"}
  </span>;
}
