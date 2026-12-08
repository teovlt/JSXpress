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
});
