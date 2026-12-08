import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { failed, ok, setSession } from "@/test/auth-client";
import { renderPage } from "@/test/render";
import { Login } from ".";

vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));

const signIn = vi.mocked(authClient.signIn.email);

const fillAndSubmit = async (password: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), "admin@example.com");
  await user.type(screen.getByLabelText("Mot de passe"), password);
  await user.click(screen.getByRole("button", { name: "Se connecter" }));
};

describe("Login page", () => {
  it("has no way to create an account, but one to reset a password", () => {
    setSession(null);
    renderPage(<Login />, { path: "/login" });
    expect(screen.queryByText(/créer un compte|inscription|sign up/i)).toBeNull();
    expect(screen.getByRole("link", { name: "Mot de passe oublié ?" })).toHaveAttribute("href", "/forgot-password");
    expect(document.title).toBe("Connexion · JSXpress");
  });

  it("shows a translated error on a wrong password", async () => {
    setSession(null);
    signIn.mockResolvedValue(failed("INVALID_EMAIL_OR_PASSWORD") as never);
    renderPage(<Login />, { path: "/login" });
    await fillAndSubmit("wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("Email ou mot de passe incorrect.");
  });

  it("opens the back office once signed in", async () => {
    setSession(null);
    signIn.mockResolvedValue(ok() as never);
    const { router } = renderPage(<Login />, { path: "/login" });
    await fillAndSubmit("the-right-password");
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
    expect(signIn).toHaveBeenCalledWith({ email: "admin@example.com", password: "the-right-password" });
  });

  it("goes back to the back-office page that sent the visitor here", async () => {
    setSession(null);
    signIn.mockResolvedValue(ok() as never);
    const { router } = renderPage(<Login />, { path: "/login", url: { pathname: "/login", state: { from: "/admin/backups" } } });
    await fillAndSubmit("the-right-password");
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/admin/backups"));
  });

  it("sends visitors already signed in straight to the back office", async () => {
    setSession("admin");
    const { router } = renderPage(<Login />, { path: "/login" });
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  });

  it("waits for the session before deciding", () => {
    setSession(undefined);
    const { router } = renderPage(<Login />, { path: "/login" });
    expect(router.state.location.pathname).toBe("/login");
  });
});
