import { languages } from "../i18n/ui";
import { Button } from "./ui/button";

export function LanguageSwitcher({ currentLang }: { currentLang: string }) {
  return (
    <div className="flex items-center gap-2">
      {Object.entries(languages).map(([lang, label]) => (
        <Button
          key={lang}
          variant={currentLang === lang ? "default" : "outline"}
          size="sm"
          asChild
        >
          <a href={`/${lang}/`}>{label}</a>
        </Button>
      ))}
    </div>
  );
}
