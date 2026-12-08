import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { usePageMeta } from "@/lib/page-meta";

export const NotFound = () => {
  const { t } = useTranslation();
  usePageMeta(t("pages.notFound.title"), t("pages.notFound.description"));

  return (
    <section className="mx-auto flex max-w-7xl flex-col items-start gap-4 px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold">{t("pages.notFound.title")}</h1>
      <p className="text-muted-foreground">{t("pages.notFound.description")}</p>
      <Button asChild>
        <Link to="/">{t("pages.notFound.backHome")}</Link>
      </Button>
    </section>
  );
};
