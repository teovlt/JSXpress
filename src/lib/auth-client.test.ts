import { describe, expect, it } from "vitest";
import { authClient, MIN_PASSWORD_LENGTH } from "./auth-client";

describe("auth client", () => {
  it("has the account methods the back office uses", () => {
    expect(typeof authClient.signIn.email).toBe("function");
    expect(typeof authClient.requestPasswordReset).toBe("function");
    expect(typeof authClient.admin.createUser).toBe("function");
  });

  it("asks for passwords as long as the server does", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(12);
  });
});
