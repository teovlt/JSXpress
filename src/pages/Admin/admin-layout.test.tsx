import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { ThemeProvider } from "@/providers/theme-provider";
import { setSession } from "@/test/auth-client";
import { DevOnly } from "./dev-only";
import { AdminLayout } from "./layout";

vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));

/** The back office with one page for everyone and one for devs, as src/router/routes.tsx sets it up. */
const renderAdmin = (url: string) => {
  const router = createMemoryRouter(
    [
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          { index: true, element: <p>accounts page</p> },
          { element: <DevOnly />, children: [{ path: "/admin/backups", element: <p>backups page</p> }] },
        ],
      },
      { path: "/login", element: <p>login page</p> },
    ],
    { initialEntries: [url] },
  );
  render(<RouterProvider router={router} />, { wrapper: ThemeProvider });
  return router;
};

describe("Back office", () => {
  it("sends visitors without a session to the sign-in page", async () => {
    setSession(null);
    const router = renderAdmin("/admin/backups");
    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(router.state.location.state).toEqual({ from: "/admin/backups" });
  });

  it("shows nothing while the session loads", () => {
    setSession(undefined);
    renderAdmin("/admin");
    expect(screen.queryByText("accounts page")).toBeNull();
    expect(screen.queryByText("login page")).toBeNull();
  });

  it("shows a dev every section", () => {
    setSession("dev");
    renderAdmin("/admin/backups");
    expect(screen.getByText("backups page")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Infos légales" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sauvegardes" })).toBeInTheDocument();
    expect(document.title).toBe("Administration · JSXpress");
  });

  it("hides the technical sections from a client's admin, even by URL", () => {
    setSession("admin");
    renderAdmin("/admin/backups");
    expect(screen.queryByText("backups page")).toBeNull();
    expect(screen.getByText("Page introuvable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Comptes" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sauvegardes" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Infos légales" })).toBeNull();
  });

  it("signs out", async () => {
    setSession("dev");
    vi.mocked(authClient.signOut).mockResolvedValue({ data: {}, error: null } as never);
    renderAdmin("/admin");
    await userEvent.setup().click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(await screen.findByText("login page")).toBeInTheDocument();
  });
});
