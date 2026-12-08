import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { failed, ok } from "@/test/auth-client";
import { renderPage } from "@/test/render";
import { ForgotPassword } from ".";

vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));

const requestReset = vi.mocked(authClient.requestPasswordReset);

const ask = async () => {
  renderPage(<ForgotPassword />, { path: "/forgot-password" });
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), "admin@example.com");
  await user.click(screen.getByRole("button", { name: "Envoyer le lien" }));
};

describe("Forgot password page", () => {
  it("asks for a link that leads to the reset page, and says it was sent", async () => {
    requestReset.mockResolvedValue(ok() as never);
    await ask();
    expect(await screen.findByRole("status")).toHaveTextContent("Si un compte existe avec cet email");
    expect(requestReset).toHaveBeenCalledWith({ email: "admin@example.com", redirectTo: "/reset-password" });
    expect(screen.getByRole("link", { name: "Retour à la connexion" })).toHaveAttribute("href", "/login");
  });

  it("explains a refusal", async () => {
    requestReset.mockResolvedValue(failed("RESET_PASSWORD_DISABLED") as never);
    await ask();
    expect(await screen.findByRole("alert")).toHaveTextContent("n'est pas activée");
  });
});
