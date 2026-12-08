import { CONTACT_HONEYPOT, contactLimits } from "@shared/contact";
import { paths } from "@shared/routes";
import { type FormEvent, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/api";
import { usePageMeta } from "@/lib/page-meta";

type Status = { kind: "idle" | "sending" | "sent" } | { kind: "error"; message: string; fields: string[] };

/** A working contact form to start from: the server emails each message through Resend (see the README). */
export const Contact = () => {
  const { t } = useTranslation();
  usePageMeta(t("contact.title"), t("contact.description"));
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setStatus({ kind: "sending" });
    try {
      await api("/contact", { method: "POST", body: form });
      setStatus({ kind: "sent" });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      const fields = error instanceof ApiError && Array.isArray(error.body.fields) ? (error.body.fields as string[]) : [];
      const message =
        status === 400 ? t("contact.errors.invalid") : status === 429 ? t("contact.errors.tooMany") : t("contact.errors.failed");
      setStatus({ kind: "error", message, fields });
    }
  };

  const invalid = (field: string) => status.kind === "error" && status.fields.includes(field);

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("contact.title")}</h1>
        <p className="text-muted-foreground">{t("contact.description")}</p>
      </div>

      {status.kind === "sent" ? (
        <p role="status" className="rounded-md border p-4">
          {t("contact.sent")}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="contact-name">{t("contact.name")}</Label>
            <Input
              id="contact-name"
              name="name"
              required
              maxLength={contactLimits.name}
              autoComplete="name"
              aria-invalid={invalid("name")}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="contact-email">{t("contact.email")}</Label>
            <Input
              id="contact-email"
              name="email"
              type="email"
              required
              maxLength={contactLimits.email}
              autoComplete="email"
              aria-invalid={invalid("email")}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="contact-message">{t("contact.message")}</Label>
            <Textarea
              id="contact-message"
              name="message"
              required
              rows={6}
              minLength={contactLimits.messageMin}
              maxLength={contactLimits.message}
              aria-invalid={invalid("message")}
            />
          </div>

          {/* Honeypot: off-screen for people, filled in by bots (the server then sends nothing) */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="contact-website">Website</label>
            <input id="contact-website" name={CONTACT_HONEYPOT} type="text" tabIndex={-1} autoComplete="off" />
          </div>

          {status.kind === "error" && (
            <p role="alert" className="text-sm text-destructive">
              {status.message}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            <Trans i18nKey="contact.privacy" components={{ privacyLink: <Link to={paths.privacy} className="underline" /> }} />
          </p>
          <div>
            <Button type="submit" disabled={status.kind === "sending"}>
              {status.kind === "sending" ? t("contact.sending") : t("contact.submit")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
};
