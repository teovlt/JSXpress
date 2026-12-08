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

  it("requires a real secret and the site URL in production", () => {
    expect(() => parseEnv({ NODE_ENV: "production" })).toThrow(/SITE_URL[\s\S]*AUTH_SECRET/);
    const env = parseEnv({ NODE_ENV: "production", SITE_URL: "https://example.com/", AUTH_SECRET: "s".repeat(32) });
    expect(env.SITE_URL).toBe("https://example.com");
  });

  it("refuses a short first-admin password", () => {
    expect(() => parseEnv({ ADMIN_EMAIL: "a@example.com", ADMIN_PASSWORD: "short" })).toThrow(/ADMIN_PASSWORD/);
  });

  it("treats empty variables as unset", () => {
    expect(parseEnv({ ADMIN_EMAIL: "", ADMIN_PASSWORD: "" }).ADMIN_EMAIL).toBeUndefined();
  });
});
