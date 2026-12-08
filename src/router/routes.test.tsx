import { emptyLegalInfo } from "@shared/legal";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { ThemeProvider } from "@/providers/theme-provider";
import { json, mockApi } from "@/test/api";
import { ok, setSession } from "@/test/auth-client";
import { routes } from "./routes";

vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));

const open = (url: string) => {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [url] })} />, { wrapper: ThemeProvider });
};

describe("the app's pages", () => {
  it.each([
    ["/", "Accueil"],
    ["/contact", "Contact"],
    ["/mentions-legales", "Mentions légales"],
    ["/confidentialite", "Politique de confidentialité"],
    ["/login", "Connexion"],
    ["/forgot-password", "Mot de passe oublié"],
    ["/reset-password", "Nouveau mot de passe"],
    ["/nothing-here", "Page introuvable"],
  ])("%s shows its page", async (url, heading) => {
    setSession(null);
    mockApi({ "GET /api/legal": json(200, emptyLegalInfo()) });
    open(url);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });

  it.each([
    ["/admin", "Administrateurs"],
    ["/admin/backups", "Sauvegardes"],
    ["/admin/legal", "Informations légales"],
    ["/admin/nothing-here", "Page introuvable"],
  ])("%s shows its back-office page to a dev", async (url, heading) => {
    setSession("dev");
    vi.mocked(authClient.admin.listUsers).mockResolvedValue(ok({ users: [] }) as never);
    mockApi({
      "GET /api/legal": json(200, emptyLegalInfo()),
      "GET /api/admin/backups": json(200, { enabled: true, schedule: null, emailsCopies: false, backups: [] }),
    });
    open(url);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });
});
