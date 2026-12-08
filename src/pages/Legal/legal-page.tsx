import type { LegalField, LegalInfo } from "@shared/legal";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "@/lib/page-meta";
import { useLegalInfo } from "./use-legal-info";

/** One value of /admin/legal, or a visible "to fill in" while the admin has not entered it. */
export const LegalValue = ({ info, field }: { info: LegalInfo; field: LegalField }) => {
  const { t } = useTranslation();
  return info[field] || <em className="text-muted-foreground">{t("legal.missing")}</em>;
};

/** Fields of /admin/legal as a list of label and value. */
export const LegalFields = ({ info, fields }: { info: LegalInfo; fields: readonly LegalField[] }) => {
  const { t } = useTranslation();
  return (
    <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
      {fields.map((field) => (
        <div key={field} className="contents">
          <dt className="text-muted-foreground">{t(`legal.fields.${field}`)}</dt>
          <dd>
            <LegalValue info={info} field={field} />
          </dd>
        </div>
      ))}
    </dl>
  );
};

export const LegalSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2">
    <h2 className="text-lg font-semibold">{title}</h2>
    {children}
  </section>
);

/** The frame of the legal pages: title, loading, and an error if the details cannot be read. */
export const LegalPage = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: (info: LegalInfo) => ReactNode;
}) => {
  const { t } = useTranslation();
  usePageMeta(title, description);
  const info = useLegalInfo();

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {info === null && (
        <p role="alert" className="text-destructive">
          {t("legal.loadFailed")}
        </p>
      )}
      {info && children(info)}
    </article>
  );
};
