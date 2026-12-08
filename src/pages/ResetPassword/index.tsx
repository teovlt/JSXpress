import { paths } from "@shared/routes";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, MIN_PASSWORD_LENGTH } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { usePageMeta } from "@/lib/page-meta";

/**
 * Where the reset email leads: Better Auth checks the link, then sends the visitor here with `?token=…`, or with
 * `?error=INVALID_TOKEN` when the link expired or was already used.
 */
export const ResetPassword = () => {
  const { t } = useTranslation();
  usePageMeta(t("resetPassword.title"));
  const [params] = useSearchParams();
  const token = params.get("token");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>, validToken: string) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword"));
    if (newPassword !== String(form.get("confirmPassword"))) return setError(t("resetPassword.mismatch"));
    setSubmitting(true);
    setError(undefined);
    const { error } = await authClient.resetPassword({ newPassword, token: validToken });
    setSubmitting(false);
    if (error) setError(authErrorMessage(t, error));
    else setDone(true);
  };

  const content = () => {
    if (!token)
      return (
        <>
          <p role="alert">{t("resetPassword.invalidLink")}</p>
          <Link to={paths.forgotPassword} className="text-sm underline">
            {t("resetPassword.askAgain")}
          </Link>
        </>
      );
    if (done)
      return (
        <>
          <p role="status">{t("resetPassword.done")}</p>
          <Button asChild>
            <Link to={paths.login}>{t("login.submit")}</Link>
          </Button>
        </>
      );
    return (
      <form onSubmit={(event) => onSubmit(event, token)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-password">{t("admin.account.newPassword")}</Label>
          <Input
            id="new-password"
            name="newPassword"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm-password">{t("resetPassword.confirm")}</Label>
          <Input
            id="confirm-password"
            name="confirmPassword"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
          />
        </div>
        <p className="text-sm text-muted-foreground">{t("admin.users.passwordHint", { count: MIN_PASSWORD_LENGTH })}</p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {t("resetPassword.submit")}
        </Button>
      </form>
    );
  };

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{t("resetPassword.title")}</h1>
          </CardTitle>
          <CardDescription>{t("resetPassword.description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{content()}</CardContent>
      </Card>
    </main>
  );
};
