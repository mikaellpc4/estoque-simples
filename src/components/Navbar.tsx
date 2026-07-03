import type { TranslationKey } from "../i18n/ui";
import { Package } from "lucide-react";
import { Button } from "./ui/button";

export function Navbar({
  t,
  lang,
  userName,
}: {
  t: (key: TranslationKey) => string;
  lang: string;
  userName?: string;
}) {
  return (
    <header className="border-b">
      <nav className="max-w-[90rem] mx-auto px-3 sm:px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <a
            href={`/${lang}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            aria-label={t("app.title")}
          >
            <Package className="h-5 w-5" />
            <span className="sr-only">{t("app.title")}</span>
          </a>
          <div className="hidden sm:flex items-center gap-4 text-sm">
            <a
              href={`/${lang}/categories`}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t("nav.categories")}
            </a>
            <a
              href={`/${lang}/products`}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t("nav.products")}
            </a>
            <a
              href={`/${lang}/movements`}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t("nav.movements")}
            </a>
            <a
              href={`/${lang}/stock`}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t("nav.restock")}
            </a>
            {userName && (
              <a
                href={`/${lang}/users`}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("nav.users")}
              </a>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {userName && (
            <form method="post" action="/api/logout">
              <Button type="submit" variant="outline" size="sm">
                {t("auth.logout")}
              </Button>
            </form>
          )}
        </div>
      </nav>
      <div className="sm:hidden border-t flex justify-around py-2 text-xs">
        <a
          href={`/${lang}/categories`}
          className="text-muted-foreground"
        >
          {t("nav.categories")}
        </a>
        <a
          href={`/${lang}/products`}
          className="text-muted-foreground"
        >
          {t("nav.products")}
        </a>
        <a
          href={`/${lang}/movements`}
          className="text-muted-foreground"
        >
          {t("nav.movements")}
        </a>
        <a
          href={`/${lang}/stock`}
          className="text-muted-foreground"
        >
          {t("nav.restock")}
        </a>
        {userName && (
          <a href={`/${lang}/users`} className="text-muted-foreground">
            {t("nav.users")}
          </a>
        )}
      </div>
    </header>
  );
}
