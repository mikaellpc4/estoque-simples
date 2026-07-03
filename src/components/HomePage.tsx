import type { TranslationKey } from "../i18n/ui";
import { Card, CardContent } from "./ui/card";
import { ArrowRightLeft, Layers, Package, PackageSearch, Users } from "lucide-react";

export function HomePage({
  t,
  lang,
}: {
  t: (key: TranslationKey) => string;
  lang: string;
}) {
  const sections = [
    {
      href: `/${lang}/categories`,
      icon: Layers,
      title: t("nav.categories"),
      desc: t("home.categories_desc"),
    },
    {
      href: `/${lang}/products`,
      icon: Package,
      title: t("nav.products"),
      desc: t("home.products_desc"),
    },
    {
      href: `/${lang}/movements`,
      icon: ArrowRightLeft,
      title: t("nav.movements"),
      desc: t("home.movements_desc"),
    },
    {
      href: `/${lang}/stock`,
      icon: PackageSearch,
      title: t("nav.restock"),
      desc: t("home.restock_desc"),
    },
    {
      href: `/${lang}/users`,
      icon: Users,
      title: t("nav.users"),
      desc: t("home.users_desc"),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{t("home.title")}</h1>
        <p className="text-muted-foreground">{t("home.subtitle")}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {sections.map((s) => (
          <a key={s.href} href={s.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardContent className="p-6 flex flex-col items-center gap-3 text-center">
                <s.icon className="h-8 w-8 text-muted-foreground" />
                <h3 className="font-semibold">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </CardContent>
            </Card>
          </a>
        ))}
      </div>
    </div>
  );
}
