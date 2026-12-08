import { useTranslation } from "react-i18next";
import { usePageMeta } from "@/lib/page-meta";

export const Home = () => {
  const { t } = useTranslation();
  usePageMeta();

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold">{t("pages.home.title")}</h1>
    </section>
  );
};
