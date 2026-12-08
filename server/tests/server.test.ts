import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parseEnv } from "../src/config/env.ts";
import { startServer } from "../src/server.ts";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
});

afterAll(async () => {
  await mongo.stop();
});

const start = async (variables: Record<string, string>) => {
  const env = parseEnv({ NODE_ENV: "test", PORT: "0", MONGODB_URI: mongo.getUri("jsxpress-start"), ...variables });
  const running = await startServer(env);
  const { port } = running.server.address() as { port: number };
  return { ...running, url: `http://localhost:${port}` };
};

describe("startServer", () => {
  it("starts everything from the environment and stops cleanly", async () => {
    const log = vi.spyOn(console, "log");
    const { url, stop } = await start({
      SITE_URL: "https://example.com",
      ADMIN_EMAIL: "admin@example.com",
      ADMIN_PASSWORD: "a-long-enough-password",
      RESEND_API_KEY: "re_test",
      CONTACT_EMAIL: "owner@example.com",
      BACKUP_ENCRYPTION_KEY: "a".repeat(64),
      BACKUP_DIR: mkdtempSync(path.join(tmpdir(), "jsxpress-start-")),
    });
    try {
      expect((await fetch(`${url}/healthz`)).status).toBe(200);
      expect(await (await fetch(`${url}/robots.txt`)).text()).toContain("https://example.com/sitemap.xml");
      expect((await fetch(`${url}/api/legal`)).status).toBe(200);
      expect(log).toHaveBeenCalledWith(expect.stringContaining("First account (dev) created"));
      expect(log).toHaveBeenCalledWith(expect.stringContaining("Backups scheduled (0 3 * * *, Europe/Paris)"));
    } finally {
      await stop();
    }
  });

  it("says what is missing when emails and backups are not set up", async () => {
    const warn = vi.spyOn(console, "warn");
    const { stop } = await start({});
    await stop();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("RESEND_API_KEY is unset"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("CONTACT_EMAIL is unset"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("BACKUP_ENCRYPTION_KEY is unset"));
  });

  it("runs no schedule when BACKUP_CRON is off", async () => {
    const log = vi.spyOn(console, "log");
    const warn = vi.spyOn(console, "warn");
    const { stop } = await start({ BACKUP_ENCRYPTION_KEY: "a".repeat(64), BACKUP_CRON: "off" });
    await stop();
    expect(log).not.toHaveBeenCalledWith(expect.stringContaining("Backups scheduled"));
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("BACKUP_ENCRYPTION_KEY"));
  });
});
