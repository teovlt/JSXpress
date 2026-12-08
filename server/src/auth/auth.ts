import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin } from "better-auth/plugins";
import type { Db } from "mongodb";

export const MIN_PASSWORD_LENGTH = 12;

/** Set by app.ts from req.ip, which honours TRUST_PROXY. */
export const CLIENT_IP_HEADER = "x-jsxpress-client-ip";

interface AuthOptions {
  secret: string;
  /** Public URL of the site: Better Auth only accepts requests coming from it. */
  baseURL: string;
}

/**
 * Accounts exist only to reach the back office, so there is no public sign-up: the endpoint is closed on the server,
 * not just hidden in the UI. The first admin comes from the seed (seed.ts), then admins create each other's accounts
 * from /admin. Everyone is an admin: `defaultRole`.
 */
export const createAuth = (db: Db, { secret, baseURL }: AuthOptions) =>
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
    },
    plugins: [admin({ defaultRole: "admin" })],
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    telemetry: { enabled: false },
  });

export type Auth = ReturnType<typeof createAuth>;
