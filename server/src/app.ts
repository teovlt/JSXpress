import { existsSync } from "node:fs";
import path from "node:path";
import { toNodeHandler } from "better-auth/node";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { isAppPage, isPrivatePage } from "../../shared/routes.ts";
import { type Auth, CLIENT_IP_HEADER } from "./auth/auth.ts";
import type { BackupService } from "./backups/service.ts";
import { isDatabaseReady } from "./config/db.ts";
import type { Env } from "./config/env.ts";
import type { Mailer } from "./email/mailer.ts";
import type { LegalStore } from "./legal/store.ts";
import { adminRouter } from "./routes/admin.ts";
import { contactRouter } from "./routes/contact.ts";
import { legalRouter } from "./routes/legal.ts";
import { seoRouter } from "./routes/seo.ts";

/**
 * Each service is optional so tests can build only what they exercise; index.ts always passes all of them.
 * Without auth, /api/auth and /api/admin are not mounted; without a mailer, /api/contact is not; without legal,
 * /api/legal is not; without siteUrl, /robots.txt and /sitemap.xml are not.
 */
interface AppOptions {
  auth?: Auth;
  mailer?: Mailer;
  /** Where contact messages go, and the site name in their subject. */
  contact?: { to?: string; siteName: string };
  backups?: BackupService;
  /** BACKUP_CRON when a schedule is running, null otherwise (shown in the back office). */
  backupSchedule?: string | null;
  legal?: LegalStore;
  /** SITE_URL: the domain written in /robots.txt and /sitemap.xml. */
  siteUrl?: string;
  staticDir?: Env["STATIC_DIR"];
  trustProxy?: Env["TRUST_PROXY"];
  /** Injected by tests; defaults to the real Mongoose connection state. */
  isDatabaseReady?: () => boolean;
}

/** Builds the Express app without listening, so tests can drive it with supertest. */
export const createApp = ({
  auth,
  mailer,
  contact = { siteName: "JSXpress" },
  backups,
  backupSchedule = null,
  legal,
  siteUrl,
  staticDir,
  trustProxy = 0,
  isDatabaseReady: dbReady = isDatabaseReady,
}: AppOptions = {}) => {
  const app = express();
  app.set("trust proxy", trustProxy);
  app.disable("x-powered-by");
  app.use(helmet());

  // Used by the Docker HEALTHCHECK: 503 until MongoDB answers, so a broken database shows as "unhealthy"
  app.get("/healthz", (_req, res) => {
    const ready = dbReady();
    res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "database unavailable" });
  });
  if (siteUrl) app.use(seoRouter(siteUrl));

  if (auth) {
    const authHandler = toNodeHandler(auth);
    // Better Auth reads the raw request body itself: it goes before express.json()
    app.all("/api/auth/{*any}", (req, res) => {
      // Its rate limiter keys on the visitor's IP. Express already resolved it from TRUST_PROXY: hand it over in a
      // header of our own, overwriting any value the client sent
      req.headers[CLIENT_IP_HEADER] = req.ip;
      return authHandler(req, res);
    });
  }

  app.use(express.json({ limit: "100kb" }));
  // One router per feature
  if (mailer) app.use("/api/contact", contactRouter({ mailer, to: contact.to, siteName: contact.siteName }));
  if (legal) app.use("/api/legal", legalRouter(legal));
  if (auth) app.use("/api/admin", adminRouter({ auth, backups, backupSchedule, legal }));
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // In production the same process serves the built site: one container, one port
  if (staticDir) {
    const indexHtml = path.join(staticDir, "index.html");
    if (!existsSync(indexHtml)) throw new Error(`STATIC_DIR has no index.html: ${staticDir}`);

    // Vite fingerprints everything under /assets, so those files never change
    app.use("/assets", express.static(path.join(staticDir, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
    app.use(express.static(staticDir, { index: false }));
    // Every other GET gets the React app, which shows the page or its "not found" screen. The status tells search
    // engines which: 200 for a page listed in shared/routes.ts, 404 otherwise.
    app.get("/{*path}", (req, res) => {
      if (isPrivatePage(req.path)) res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.status(isAppPage(req.path) ? 200 : 404).sendFile(indexHtml);
    });
  }

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = typeof err.status === "number" ? err.status : 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? "Internal server error" : err.message });
  };
  app.use(errorHandler);

  return app;
};
