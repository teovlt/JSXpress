import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, MIN_PASSWORD_LENGTH } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

type Session = typeof authClient.$Infer.Session;
type User = Session["user"];

/** The back office's accounts: every account is an admin, created here by another admin. */
export const AdminUsers = () => {
  const { t, i18n } = useTranslation();
  const session = useOutletContext<Session>();
  const [users, setUsers] = useState<User[]>([]);

  const loadUsers = useCallback(async () => {
    const { data, error } = await authClient.admin.listUsers({ query: { limit: 100, sortBy: "createdAt" } });
    if (error) toast.error(authErrorMessage(t, error));
    else setUsers(data.users as User[]);
  }, [t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const removeUser = async (user: User) => {
    if (!window.confirm(t("admin.users.confirmRemove", { email: user.email }))) return;
    const { error } = await authClient.admin.removeUser({ userId: user.id });
    if (error) return toast.error(authErrorMessage(t, error));
    toast.success(t("admin.users.removed"));
    loadUsers();
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("admin.users.title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("admin.users.listTitle")}</h2>
          </CardTitle>
          <CardDescription>{t("admin.users.listDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {users.map((user) => (
              <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">
                    {user.name} {user.id === session.user.id && <span className="text-muted-foreground">({t("admin.users.you")})</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {user.email} · {t("admin.users.since", { date: new Date(user.createdAt).toLocaleDateString(i18n.language) })}
                  </p>
                </div>
                {user.id !== session.user.id && (
                  <Button variant="outline" size="sm" onClick={() => removeUser(user)}>
                    {t("admin.users.remove")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <CreateAdminCard onCreated={loadUsers} />
      <ChangePasswordCard />
    </>
  );
};

const CreateAdminCard = ({ onCreated }: { onCreated: () => void }) => {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSubmitting(true);
    const { error } = await authClient.admin.createUser({
      name: String(form.get("name")),
      email: String(form.get("email")),
      password: String(form.get("password")),
      role: "admin",
    });
    setSubmitting(false);
    if (error) return toast.error(authErrorMessage(t, error));
    toast.success(t("admin.users.created"));
    formElement.reset();
    onCreated();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("admin.users.createTitle")}</h2>
        </CardTitle>
        <CardDescription>{t("admin.users.createDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-name">{t("admin.users.name")}</Label>
            <Input id="new-name" name="name" required autoComplete="off" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-email">{t("login.email")}</Label>
            <Input id="new-email" name="email" type="email" required autoComplete="off" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-password">{t("login.password")}</Label>
            <Input id="new-password" name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" />
          </div>
          <p className="text-sm text-muted-foreground sm:col-span-3">{t("admin.users.passwordHint", { count: MIN_PASSWORD_LENGTH })}</p>
          <div>
            <Button type="submit" disabled={submitting}>
              {t("admin.users.create")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

const ChangePasswordCard = () => {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSubmitting(true);
    const { error } = await authClient.changePassword({
      currentPassword: String(form.get("currentPassword")),
      newPassword: String(form.get("newPassword")),
      revokeOtherSessions: true,
    });
    setSubmitting(false);
    if (error) return toast.error(authErrorMessage(t, error));
    toast.success(t("admin.account.passwordChanged"));
    formElement.reset();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("admin.account.title")}</h2>
        </CardTitle>
        <CardDescription>{t("admin.account.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="current-password">{t("admin.account.currentPassword")}</Label>
            <Input id="current-password" name="currentPassword" type="password" required autoComplete="current-password" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="next-password">{t("admin.account.newPassword")}</Label>
            <Input
              id="next-password"
              name="newPassword"
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
            />
          </div>
          <div>
            <Button type="submit" disabled={submitting}>
              {t("admin.account.submit")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};
