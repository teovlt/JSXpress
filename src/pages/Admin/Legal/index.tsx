import { LEGAL_FIELD_MAX, type LegalField, type LegalInfo, legalFields } from "@shared/legal";
import { paths } from "@shared/routes";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { useLegalInfo } from "@/pages/Legal/use-legal-info";

const FieldInput = ({ field, info }: { field: LegalField; info: LegalInfo }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`legal-${field}`}>{t(`legal.fields.${field}`)}</Label>
      <Input
        id={`legal-${field}`}
        name={field}
        defaultValue={info[field]}
        maxLength={LEGAL_FIELD_MAX}
        placeholder={t(`admin.legal.placeholders.${field}`)}
      />
    </div>
  );
};

/** The details shown on the legal notice and the privacy policy: who publishes the site, who hosts it. */
export const AdminLegal = () => {
  const { t } = useTranslation();
  const info = useLegalInfo();
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    try {
      await api("/admin/legal", { method: "PUT", body: form });
      toast.success(t("admin.legal.saved"));
    } catch {
      toast.error(t("admin.legal.failed"));
    } finally {
      setSaving(false);
    }
  };

  if (info === null) return <p role="alert">{t("legal.loadFailed")}</p>;
  if (!info) return null;

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("admin.legal.title")}</h1>
        <p className="text-muted-foreground">
          {t("admin.legal.description")}{" "}
          <Link to={paths.legalNotice} className="underline">
            {t("legal.notice.title")}
          </Link>
          {" · "}
          <Link to={paths.privacy} className="underline">
            {t("legal.privacy.title")}
          </Link>
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("legal.notice.publisher")}</h2>
            </CardTitle>
            <CardDescription>{t("admin.legal.publisherDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {legalFields.publisher.map((field) => (
              <FieldInput key={field} field={field} info={info} />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("legal.notice.host")}</h2>
            </CardTitle>
            <CardDescription>{t("admin.legal.hostDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {legalFields.host.map((field) => (
              <FieldInput key={field} field={field} info={info} />
            ))}
          </CardContent>
        </Card>

        <div>
          <Button type="submit" disabled={saving}>
            {t("admin.legal.save")}
          </Button>
        </div>
      </form>
    </>
  );
};
