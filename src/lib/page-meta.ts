import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/** The text of a `<meta name="…">` tag in the page's head, created when index.html does not have it. */
const setMeta = (name: string, content: string) => {
  let meta = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = name;
    document.head.append(meta);
  }
  meta.content = content;
};

/**
 * Gives a page its own tab title ("Contact · Site name") and search-engine description, in the visitor's language.
 * Without a title, the page is the home page: the site name alone. Without a description, the site's own.
 */
export const usePageMeta = (title?: string, description?: string) => {
  const { t } = useTranslation();
  const siteName = t("site.name");
  const text = description ?? t("site.description");

  useEffect(() => {
    document.title = title ? `${title} · ${siteName}` : siteName;
    setMeta("description", text);
  }, [title, siteName, text]);
};
