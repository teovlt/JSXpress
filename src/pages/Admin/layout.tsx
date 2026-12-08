import { isDev } from "@shared/roles";
import { paths } from "@shared/routes";
import { useTranslation } from "react-i18next";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { LanguageChanger } from "@/components/customs/language-changer";
import { ThemeChanger } from "@/components/customs/theme-changer";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { usePageMeta } from "@/lib/page-meta";

/** The back office's pages: add one here and in src/router/routes.tsx. `devOnly` pages are hidden from the client. */
const sections = [
  { to: paths.admin, labelKey: "admin.nav.users", devOnly: false },
  { to: paths.adminLegal, labelKey: "admin.nav.legal", devOnly: true },
  { to: paths.adminBackups, labelKey: "admin.nav.backups", devOnly: true },
];

/** Every /admin page goes through here: visitors without a session are sent to the sign-in page. */
export const AdminLayout = () => {
  const { t } = useTranslation();
  usePageMeta(t("admin.title"));
  const navigate = useNavigate();
  const location = useLocation();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return null;
  if (!session) return <Navigate to={paths.login} replace state={{ from: location.pathname }} />;

  const signOut = async () => {
    await authClient.signOut();
    navigate(paths.login, { replace: true });
  };

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <nav className="flex items-center gap-4">
            <span className="font-semibold">{t("admin.title")}</span>
            {sections
              .filter(({ devOnly }) => !devOnly || isDev(session.user.role))
              .map(({ to, labelKey }) => (
                <NavLink key={to} to={to} end className="text-sm font-medium aria-[current=page]:underline">
                  {t(labelKey)}
                </NavLink>
              ))}
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to={paths.home}>{t("admin.viewSite")}</Link>
            </Button>
            <ThemeChanger />
            <LanguageChanger />
            <Button variant="outline" size="sm" onClick={signOut}>
              {t("admin.signOut")}
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <Outlet context={session} />
      </main>
    </>
  );
};
