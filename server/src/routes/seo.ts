import { Router } from "express";
import { indexablePaths } from "../../../shared/routes.ts";

/** Lets every crawler in, except on the API, and points it to the sitemap. */
export const robotsTxt = (siteUrl: string) => `User-agent: *\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`;

/** Every public page without a parameter, from shared/routes.ts: adding a page there adds it here. */
export const sitemapXml = (siteUrl: string, paths: readonly string[] = indexablePaths) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${siteUrl}${path === "/" ? "/" : path}</loc></url>`).join("\n")}
</urlset>
`;

/** /robots.txt and /sitemap.xml, built from SITE_URL so they hold the real domain. */
export const seoRouter = (siteUrl: string) => {
  const router = Router();
  router.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(robotsTxt(siteUrl));
  });
  router.get("/sitemap.xml", (_req, res) => {
    res.type("application/xml").send(sitemapXml(siteUrl));
  });
  return router;
};
