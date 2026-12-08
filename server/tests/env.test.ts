import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env.ts";

describe("parseEnv", () => {
  it("fills in development defaults", () => {
    const env = parseEnv({});
    expect(env.PORT).toBe(3000);
    expect(env.MONGODB_URI).toBe("mongodb://localhost:27017/jsxpress");
  });

  it("names every invalid variable", () => {
    expect(() => parseEnv({ PORT: "abc", MONGODB_URI: "postgres://x" })).toThrow(/PORT[\s\S]*MONGODB_URI/);
  });

  it("requires the site URL and real secrets in production", () => {
    expect(() => parseEnv({ NODE_ENV: "production" })).toThrow(/SITE_URL[\s\S]*AUTH_SECRET[\s\S]*BACKUP_ENCRYPTION_KEY/);
    const env = parseEnv({
      NODE_ENV: "production",
      SITE_URL: "https://example.com/",
      AUTH_SECRET: "s".repeat(32),
      BACKUP_ENCRYPTION_KEY: "f".repeat(64),
    });
    expect(env.SITE_URL).toBe("https://example.com");
  });

  it("refuses a backup key that is not 64 hexadecimal characters", () => {
    expect(() => parseEnv({ BACKUP_ENCRYPTION_KEY: "my-password" })).toThrow(/BACKUP_ENCRYPTION_KEY/);
  });

  it("refuses a short first-admin password", () => {
    expect(() => parseEnv({ ADMIN_EMAIL: "a@example.com", ADMIN_PASSWORD: "short" })).toThrow(/ADMIN_PASSWORD/);
  });

  it("treats empty variables as unset", () => {
    // A .env copied from .env.example has empty lines like `AUTH_SECRET=`: they must not break development
    const env = parseEnv({
      ADMIN_EMAIL: "",
      ADMIN_PASSWORD: "",
      AUTH_SECRET: "",
      SITE_URL: "",
      BACKUP_ENCRYPTION_KEY: "",
      CONTACT_EMAIL: "",
    });
    expect(env.ADMIN_EMAIL).toBeUndefined();
    expect(env.SITE_URL).toBe("http://localhost:5173");
  });
});
