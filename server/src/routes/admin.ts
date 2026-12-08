import { fromNodeHeaders } from "better-auth/node";
import { type RequestHandler, Router } from "express";
import type { Role } from "../../../shared/roles.ts";
import type { Auth } from "../auth/auth.ts";
import type { BackupService } from "../backups/service.ts";
import { type LegalStore, legalInfoSchema } from "../legal/store.ts";

/** Lets the request through only with a session whose role is one of `allowed`. */
export const requireRole =
  (auth: Auth, allowed: readonly Role[]): RequestHandler =>
  async (req, res, next) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      res.status(401).json({ error: "Sign in first" });
      return;
    }
    if (!allowed.includes(session.user.role as Role)) {
      res.status(403).json({ error: `Only for: ${allowed.join(", ")}` });
      return;
    }
    res.locals.session = session;
    next();
  };

interface AdminRouterOptions {
  auth: Auth;
  /** Each feature is optional so tests can mount only what they exercise; index.ts passes all of them. */
  backups?: BackupService;
  backupSchedule?: string | null;
  legal?: LegalStore;
}

/**
 * /api/admin: the back office's own API (accounts go through Better Auth's /api/auth/admin). Backups and the legal
 * information are the developer's business: dev accounts only.
 */
export const adminRouter = ({ auth, backups, backupSchedule = null, legal }: AdminRouterOptions) => {
  const router = Router();
  router.use(requireRole(auth, ["dev"]));
  if (backups) mountBackups(router, backups, backupSchedule);
  if (legal) mountLegal(router, legal);
  return router;
};

const mountLegal = (router: Router, legal: LegalStore) => {
  router.put("/legal", async (req, res) => {
    const parsed = legalInfoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid legal information", fields: parsed.error.issues.map((issue) => issue.path.join(".")) });
      return;
    }
    res.json(await legal.save(parsed.data));
  });
};

const mountBackups = (router: Router, backups: BackupService, backupSchedule: string | null) => {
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
};
