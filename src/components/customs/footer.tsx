import { paths } from "@shared/routes";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

/** Who made the site: credited in the footer and on the legal notice. */
export const AUTHOR = { name: "Téo Villet", url: "https://teovillet.fr" } as const;

export const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          © {new Date().getFullYear()} {t("footer.rights")}
        </p>
        <nav aria-label={t("footer.legal")} className="flex flex-wrap gap-4">
          <Link to={paths.legalNotice} className="hover:underline">
            {t("legal.notice.title")}
          </Link>
          <Link to={paths.privacy} className="hover:underline">
            {t("legal.privacy.title")}
          </Link>
        </nav>
        <p>
          {t("footer.madeBy")}{" "}
          <a href={AUTHOR.url} className="underline">
            {AUTHOR.name}
          </a>
        </p>
      </div>
    </footer>
  );
};
