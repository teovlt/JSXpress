import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";

describe("GET /healthz", () => {
  it("answers 200 when the database is connected", async () => {
    const res = await request(createApp({ isDatabaseReady: () => true })).get("/healthz");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("answers 503 when the database is down", async () => {
    const res = await request(createApp({ isDatabaseReady: () => false })).get("/healthz");
    expect(res.status).toBe(503);
  });
});

describe("API", () => {
  it("answers unknown API routes with a JSON 404, not the site", async () => {
    const res = await request(createApp()).get("/api/nothing-here");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });
});

describe("built site", () => {
  let staticDir: string;

  beforeAll(() => {
    staticDir = mkdtempSync(path.join(tmpdir(), "jsxpress-dist-"));
    writeFileSync(path.join(staticDir, "index.html"), "<!doctype html><title>app</title>");
    mkdirSync(path.join(staticDir, "assets"));
    writeFileSync(path.join(staticDir, "assets", "index-abc123.js"), "console.log(1)");
  });

  it("serves the React app with 200 on a known page", async () => {
    const res = await request(createApp({ staticDir })).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>app</title>");
  });

  it("serves the React app with a real 404 on an unknown page, so it is never indexed", async () => {
    const res = await request(createApp({ staticDir })).get("/some/made-up/page");
    expect(res.status).toBe(404);
    expect(res.text).toContain("<title>app</title>");
  });

  it("keeps the back office out of search engines", async () => {
    const admin = await request(createApp({ staticDir })).get("/admin/users");
    expect(admin.status).toBe(200);
    expect(admin.headers["x-robots-tag"]).toBe("noindex, nofollow");
    const home = await request(createApp({ staticDir })).get("/");
    expect(home.headers["x-robots-tag"]).toBeUndefined();
  });

  it("caches fingerprinted assets for a year", async () => {
    const res = await request(createApp({ staticDir })).get("/assets/index-abc123.js");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toContain("immutable");
  });

  it("answers a missing asset with 404 instead of the page", async () => {
    const res = await request(createApp({ staticDir })).get("/assets/gone.js");
    expect(res.status).toBe(404);
  });

  it("refuses to start without a built site in STATIC_DIR", () => {
    expect(() => createApp({ staticDir: tmpdir() })).toThrow(/index.html/);
  });
});
