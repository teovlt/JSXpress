import { paths } from "@shared/routes";
import { Menu } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LanguageChanger } from "./language-changer";
import { ThemeChanger } from "./theme-changer";

/** Add a page here and it shows in both the desktop and the mobile menu. */
const links = [
  { to: paths.home, labelKey: "navbar.home" },
  { to: paths.contact, labelKey: "navbar.contact" },
];

export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();

  const navLinks = (onClick?: () => void) =>
    links.map(({ to, labelKey }) => (
      <NavLink key={to} to={to} end onClick={onClick} className="text-sm font-medium aria-[current=page]:underline">
        {t(labelKey)}
      </NavLink>
    ));

  return (
    <header className="sticky top-0 z-50 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <NavLink to="/" className="font-semibold">
          {t("site.name")}
        </NavLink>

        <nav className="hidden items-center gap-4 md:flex">
          {navLinks()}
          <ThemeChanger />
          <LanguageChanger />
        </nav>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon" aria-label={t("navbar.openMenu")}>
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent className="gap-4 p-4">
            <SheetTitle>{t("site.name")}</SheetTitle>
            <nav className="flex flex-col gap-4">{navLinks(() => setOpen(false))}</nav>
            <div className="flex gap-2">
              <ThemeChanger />
              <LanguageChanger />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
};
