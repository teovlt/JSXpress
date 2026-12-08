import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { admin } from "better-auth/plugins";
import { adminAc } from "better-auth/plugins/admin/access";
import type { Db } from "mongodb";
import { canManageRole } from "../../../shared/roles.ts";
import { escapeHtml, type Mailer } from "../email/mailer.ts";

export const MIN_PASSWORD_LENGTH = 12;

/** Set by app.ts from req.ip, which honours TRUST_PROXY. */
export const CLIENT_IP_HEADER = "x-jsxpress-client-ip";

/** How long a password reset link works. */
export const RESET_LINK_MINUTES = 60;

interface AuthOptions {
  secret: string;
  /** Public URL of the site: Better Auth only accepts requests coming from it. */
  baseURL: string;
  /** Sends the password reset emails. Without it, "forgot password" is refused. */
  mailer?: Mailer;
  siteName?: string;
}

export const resetPasswordEmail = (url: string, siteName: string) => ({
  subject: `[${siteName}] Reset your password`,
  text: `Someone asked to reset the password of your ${siteName} back-office account.\n\nChoose a new one here (the link works for ${RESET_LINK_MINUTES} minutes, once):\n${url}\n\nIf it was not you, ignore this email: your password stays the same.`,
  html: `<p>Someone asked to reset the password of your ${escapeHtml(siteName)} back-office account.</p>
<p><a href="${escapeHtml(url)}">Choose a new password</a> (the link works for ${RESET_LINK_MINUTES} minutes, once).</p>
<p style="color: #666">If it was not you, ignore this email: your password stays the same.</p>`,
});

/**
 * The admin plugin's endpoints the back office uses. The others (set-role, set-user-password, impersonate-user,
 * ban-user…) are closed: they would let a client's admin act as, or turn into, a dev.
 */
const OPEN_ADMIN_ENDPOINTS = new Set(["/admin/list-users", "/admin/create-user", "/admin/remove-user"]);

const roleNotAllowed = () =>
  new APIError("FORBIDDEN", { code: "ROLE_NOT_ALLOWED", message: "Only a dev can create or remove a dev account" });

/**
 * Enforces the roles of shared/roles.ts on the account endpoints. Calls made from the server itself (the seed, the
 * create-admin script) have no request and are trusted.
 */
const guardAdminEndpoints = createAuthMiddleware(async (ctx) => {
  if (!ctx.path.startsWith("/admin/") || !ctx.request) return;
  if (!OPEN_ADMIN_ENDPOINTS.has(ctx.path)) throw new APIError("NOT_FOUND", { code: "NOT_AVAILABLE", message: "Not available" });

  const session = await getSessionFromCtx(ctx);
  // Signed out: the endpoint itself answers 401
  if (!session) return;
  const actorRole = session.user.role;

  if (ctx.path === "/admin/create-user") {
    const body = ctx.body as { role?: unknown; data?: { role?: unknown } };
    const role = body.role ?? body.data?.role ?? "admin";
    if (typeof role !== "string" || !canManageRole(actorRole, role)) throw roleNotAllowed();
  }
  if (ctx.path === "/admin/remove-user") {
    const target = await ctx.context.internalAdapter.findUserById(String((ctx.body as { userId?: unknown }).userId));
    if (target && !canManageRole(actorRole, (target as { role?: string }).role)) throw roleNotAllowed();
  }
});

/**
 * Accounts exist only to reach the back office, so there is no public sign-up: the endpoint is closed on the server,
 * not just hidden in the UI. The first admin comes from the seed (seed.ts), then admins create each other's accounts
 * from /admin. Every account is an `admin` (the client) or a `dev` (you): see shared/roles.ts.
 */
export const createAuth = (db: Db, { secret, baseURL, mailer, siteName = "JSXpress" }: AuthOptions) =>
  betterAuth({
    secret,
    baseURL,
    basePath: "/api/auth",
    // No client given: MongoDB runs as a standalone server, without the replica set transactions need
    database: mongodbAdapter(db),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      // "Forgot password": the email links to /api/auth/reset-password/<token>, which sends the visitor on to
      // /reset-password?token=… in the React app. Better Auth answers the same whether the email exists or not.
      sendResetPassword: mailer
        ? async ({ user, url }) => {
            await mailer.send({ to: user.email, ...resetPasswordEmail(url, siteName) });
          }
        : undefined,
      resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
      revokeSessionsOnPasswordReset: true,
    },
    // Both roles may use the account endpoints; guardAdminEndpoints decides which accounts each one can touch
    plugins: [admin({ defaultRole: "admin", adminRoles: ["admin", "dev"], roles: { admin: adminAc, dev: adminAc } })],
    hooks: { before: guardAdminEndpoints },
    // Applies in production: at most 3 reset emails per visitor IP every 15 minutes
    rateLimit: { customRules: { "/request-password-reset": { window: 15 * 60, max: 3 } } },
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    telemetry: { enabled: false },
  });

export type Auth = ReturnType<typeof createAuth>;
