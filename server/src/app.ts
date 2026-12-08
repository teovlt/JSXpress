import { existsSync } from "node:fs";
import path from "node:path";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { isDatabaseReady } from "./config/db.ts";
import type { Env } from "./config/env.ts";
import { apiRouter } from "./routes/index.ts";

interface AppOptions {
  staticDir?: Env["STATIC_DIR"];
  trustProxy?: Env["TRUST_PROXY"];
  /** Injected by tests; defaults to the real Mongoose connection state. */
  isDatabaseReady?: () => boolean;
}

/** Builds the Express app without listening, so tests can drive it with supertest. */
export const createApp = ({ staticDir, trustProxy = 0, isDatabaseReady: dbReady = isDatabaseReady }: AppOptions = {}) => {
  const app = express();
  app.set("trust proxy", trustProxy);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));

  // Used by the Docker HEALTHCHECK: 503 until MongoDB answers, so a broken database shows as "unhealthy"
  app.get("/healthz", (_req, res) => {
    const ready = dbReady();
    res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "database unavailable" });
  });

  app.use("/api", apiRouter);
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
    // Any other GET is a page of the React app: the router decides what to show
    app.get("/{*path}", (_req, res) => {
      res.sendFile(indexHtml);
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
