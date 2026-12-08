import { paths } from "@shared/routes";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { usePageMeta } from "@/lib/page-meta";

/** Asks for a reset link by email. The answer is the same whether the account exists or not. */
export const ForgotPassword = () => {
  const { t } = useTranslation();
  usePageMeta(t("forgotPassword.title"));
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setSubmitting(true);
    setError(undefined);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: paths.resetPassword });
    setSubmitting(false);
    if (error) setError(authErrorMessage(t, error));
    else setSent(true);
  };

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{t("forgotPassword.title")}</h1>
          </CardTitle>
          <CardDescription>{t("forgotPassword.description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {sent ? (
            <p role="status">{t("forgotPassword.sent")}</p>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">{t("login.email")}</Label>
                <Input id="email" name="email" type="email" autoComplete="username" required />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" disabled={submitting}>
                {t("forgotPassword.submit")}
              </Button>
            </form>
          )}
          <Link to={paths.login} className="text-sm text-muted-foreground underline">
            {t("forgotPassword.backToLogin")}
          </Link>
        </CardContent>
      </Card>
    </main>
  );
};
