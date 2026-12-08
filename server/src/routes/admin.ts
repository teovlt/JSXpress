import { fromNodeHeaders } from "better-auth/node";
import { type RequestHandler, Router } from "express";
import type { Auth } from "../auth/auth.ts";
import type { BackupService } from "../backups/service.ts";

/** Lets the request through only with an admin session (every account is an admin, but the role is checked). */
export const requireAdmin =
  (auth: Auth): RequestHandler =>
  async (req, res, next) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      res.status(401).json({ error: "Sign in first" });
      return;
    }
    if (session.user.role !== "admin") {
      res.status(403).json({ error: "Admins only" });
      return;
    }
    res.locals.session = session;
    next();
  };

interface AdminRouterOptions {
  auth: Auth;
  backups: BackupService;
  backupSchedule: string | null;
}

/** /api/admin: the back office's own API (accounts go through Better Auth's /api/auth/admin). */
export const adminRouter = ({ auth, backups, backupSchedule }: AdminRouterOptions) => {
  const router = Router();
  router.use(requireAdmin(auth));

  router.get("/backups", async (_req, res) => {
    res.json({
      enabled: backups.enabled,
      schedule: backupSchedule,
      emailsCopies: backups.emailsCopies,
      backups: await backups.list(),
    });
  });

  router.post("/backups", async (_req, res) => {
    if (!backups.enabled) {
      res.status(409).json({ error: "Backups are disabled: BACKUP_ENCRYPTION_KEY is unset" });
      return;
    }
    res.status(201).json(await backups.run("manual"));
  });

  router.get("/backups/:name", async (req, res) => {
    const content = await backups.read(req.params.name);
    if (!content) {
      res.status(404).json({ error: "No such backup" });
      return;
    }
    res.attachment(req.params.name).type("application/octet-stream").send(content);
  });

  return router;
};
