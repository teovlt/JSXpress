import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { renderPage } from "@/test/render";
import { Login } from ".";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: vi.fn(),
    signIn: { email: vi.fn() },
  },
}));

const signIn = vi.mocked(authClient.signIn.email);
const useSession = vi.mocked(authClient.useSession);

const fillAndSubmit = async (password: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), "admin@example.com");
  await user.type(screen.getByLabelText("Mot de passe"), password);
  await user.click(screen.getByRole("button", { name: "Se connecter" }));
};

describe("Login page", () => {
  beforeEach(() => {
    useSession.mockReturnValue({ data: null, isPending: false } as unknown as ReturnType<typeof useSession>);
  });

  it("has no way to create an account", () => {
    renderPage(<Login />, { path: "/login" });
    expect(screen.queryByText(/créer un compte|inscription|sign up/i)).toBeNull();
  });

  it("shows a translated error on a wrong password", async () => {
    signIn.mockResolvedValue({ data: null, error: { code: "INVALID_EMAIL_OR_PASSWORD", status: 401 } } as never);
    renderPage(<Login />, { path: "/login" });
    await fillAndSubmit("wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("Email ou mot de passe incorrect.");
  });

  it("opens the back office once signed in", async () => {
    signIn.mockResolvedValue({ data: {}, error: null } as never);
    const { router } = renderPage(<Login />, { path: "/login" });
    await fillAndSubmit("the-right-password");
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
    expect(signIn).toHaveBeenCalledWith({ email: "admin@example.com", password: "the-right-password" });
  });

  it("sends visitors already signed in straight to the back office", async () => {
    useSession.mockReturnValue({ data: { user: {} }, isPending: false } as unknown as ReturnType<typeof useSession>);
    const { router } = renderPage(<Login />, { path: "/login" });
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  });
});
