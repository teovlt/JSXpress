import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { failed, ok } from "@/test/auth-client";
import { renderPage } from "@/test/render";
import { ResetPassword } from ".";

vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));

const resetPassword = vi.mocked(authClient.resetPassword);

const choose = async (password: string, confirmation = password) => {
  renderPage(<ResetPassword />, { path: "/reset-password", url: "/reset-password?token=abc" });
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nouveau mot de passe"), password);
  await user.type(screen.getByLabelText("Confirmer le mot de passe"), confirmation);
  await user.click(screen.getByRole("button", { name: "Enregistrer" }));
};

describe("Reset password page", () => {
  it("sets the new password with the link's token", async () => {
    resetPassword.mockResolvedValue(ok() as never);
    await choose("a-brand-new-password");
    expect(await screen.findByRole("status")).toHaveTextContent("Mot de passe changé");
    expect(resetPassword).toHaveBeenCalledWith({ newPassword: "a-brand-new-password", token: "abc" });
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login");
  });

  it("checks that both passwords match before sending anything", async () => {
    await choose("a-brand-new-password", "another-password!");
    expect(screen.getByRole("alert")).toHaveTextContent("Les deux mots de passe sont différents.");
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("explains a link that no longer works", async () => {
    resetPassword.mockResolvedValue(failed("INVALID_TOKEN") as never);
    await choose("a-brand-new-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("Ce lien n'est plus valide");
  });

  it("offers a new link when it arrives without a token", () => {
    renderPage(<ResetPassword />, { path: "/reset-password", url: "/reset-password?error=INVALID_TOKEN" });
    expect(screen.getByRole("alert")).toHaveTextContent("Ce lien n'est plus valide");
    expect(screen.getByRole("link", { name: "Demander un nouveau lien" })).toHaveAttribute("href", "/forgot-password");
  });
});
