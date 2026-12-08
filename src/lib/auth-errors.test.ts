import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./auth-errors";
import i18n from "./i18n";

const t = i18n.t.bind(i18n);

describe("authErrorMessage", () => {
  it("translates a known code", () => {
    expect(authErrorMessage(t, { code: "INVALID_EMAIL_OR_PASSWORD" })).toBe("Email ou mot de passe incorrect.");
  });

  it("falls back on the server's message for an unknown code", () => {
    expect(authErrorMessage(t, { code: "SOMETHING_NEW", message: "Something new happened" })).toBe("Something new happened");
  });

  it("says something went wrong when there is nothing to show", () => {
    expect(authErrorMessage(t, null)).toBe("Une erreur est survenue, réessayez.");
    expect(authErrorMessage(t, { code: "SOMETHING_NEW", message: "" })).toBe("Une erreur est survenue, réessayez.");
  });
});
