import { legalFields } from "@shared/legal";
import { paths } from "@shared/routes";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { AUTHOR } from "@/components/customs/footer";
import { LegalFields, LegalPage, LegalSection } from "./legal-page";

/**
 * Legal notice ("mentions légales", required on every professional French site by the LCEN). The details come from
 * /admin/legal; the wording is a starting point to adapt with the client.
 */
export const LegalNotice = () => {
  const { t } = useTranslation();

  return (
    <LegalPage title={t("legal.notice.title")} description={t("legal.notice.description")}>
      {(info) => (
        <>
          <LegalSection title={t("legal.notice.publisher")}>
            <LegalFields info={info} fields={legalFields.publisher} />
          </LegalSection>

          <LegalSection title={t("legal.notice.host")}>
            <LegalFields info={info} fields={legalFields.host} />
          </LegalSection>

          <LegalSection title={t("legal.notice.ipTitle")}>
            <p>{t("legal.notice.ipText")}</p>
          </LegalSection>

          <LegalSection title={t("legal.notice.dataTitle")}>
            <p>
              <Trans i18nKey="legal.notice.dataText" components={{ privacyLink: <Link to={paths.privacy} className="underline" /> }} />
            </p>
          </LegalSection>

          <LegalSection title={t("legal.notice.madeByTitle")}>
            <p>
              {AUTHOR.name} ·{" "}
              <a href={AUTHOR.url} className="underline">
                {AUTHOR.url.replace(/^https?:\/\//, "")}
              </a>
            </p>
          </LegalSection>
        </>
      )}
    </LegalPage>
  );
};
