import { Trans, useTranslation } from "react-i18next";
import { LegalPage, LegalSection, LegalValue } from "./legal-page";

/**
 * Privacy policy (RGPD), written for what the boilerplate does: a contact form emailed through Resend, no tracking,
 * no advertising cookies. Update it as soon as the site collects anything else (analytics, newsletter, payments…).
 */
export const Privacy = () => {
  const { t } = useTranslation();

  return (
    <LegalPage title={t("legal.privacy.title")} description={t("legal.privacy.description")}>
      {(info) => (
        <>
          <LegalSection title={t("legal.privacy.controllerTitle")}>
            <p>
              {t("legal.privacy.controllerText")} <LegalValue info={info} field="publisherName" />,{" "}
              <LegalValue info={info} field="publisherAddress" /> (<LegalValue info={info} field="publisherEmail" />
              ).
            </p>
          </LegalSection>

          <LegalSection title={t("legal.privacy.contactTitle")}>
            <p>{t("legal.privacy.contactText")}</p>
          </LegalSection>

          <LegalSection title={t("legal.privacy.processorsTitle")}>
            <p>{t("legal.privacy.processorsText", { host: info.hostName || t("legal.missing") })}</p>
          </LegalSection>

          <LegalSection title={t("legal.privacy.cookiesTitle")}>
            <p>{t("legal.privacy.cookiesText")}</p>
          </LegalSection>

          <LegalSection title={t("legal.privacy.rightsTitle")}>
            <p>
              {t("legal.privacy.rightsText")} <LegalValue info={info} field="publisherEmail" />.
            </p>
            <p>
              <Trans
                i18nKey="legal.privacy.cnil"
                // biome-ignore lint/a11y/useAnchorContent: Trans puts the translated text inside the link
                components={{ cnilLink: <a href="https://www.cnil.fr/fr/plaintes" className="underline" rel="noreferrer" /> }}
              />
            </p>
          </LegalSection>
        </>
      )}
    </LegalPage>
  );
};
