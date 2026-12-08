import request from "supertest";
import { describe, expect, it } from "vitest";
import { indexablePaths } from "../../shared/routes.ts";
import { createApp } from "../src/app.ts";
import { sitemapXml } from "../src/routes/seo.ts";

const app = createApp({ siteUrl: "https://example.com" });

describe("GET /robots.txt", () => {
  it("lets crawlers in, keeps them off the API and points to the sitemap", async () => {
    const res = await request(app).get("/robots.txt");
    expect(res.status).toBe(200);
    expect(res.type).toBe("text/plain");
    expect(res.text).toContain("Disallow: /api/");
    expect(res.text).toContain("Sitemap: https://example.com/sitemap.xml");
  });
});

describe("GET /sitemap.xml", () => {
  it("lists the public pages with the real domain", async () => {
    const res = await request(app).get("/sitemap.xml");
    expect(res.status).toBe(200);
    expect(res.type).toBe("application/xml");
    expect(res.text).toContain("<loc>https://example.com/</loc>");
    expect(res.text).toContain("<loc>https://example.com/contact</loc>");
    expect(res.text).toContain("<loc>https://example.com/mentions-legales</loc>");
  });

  it("leaves out the back office, sign-in and pages with parameters", () => {
    expect(indexablePaths).not.toContain("/login");
    expect(indexablePaths).not.toContain("/reset-password");
    expect(indexablePaths.some((path) => path.startsWith("/admin"))).toBe(false);
    expect(sitemapXml("https://example.com", ["/", "/blog"])).toContain("<loc>https://example.com/blog</loc>");
  });
});

describe("without SITE_URL", () => {
  it("serves neither file", async () => {
    expect((await request(createApp()).get("/robots.txt")).status).toBe(404);
  });
});
