import { adminClient } from "better-auth/client/plugins";
import { adminAc } from "better-auth/plugins/admin/access";
import { createAuthClient } from "better-auth/react";

/** Talks to /api/auth on the same origin (Vite forwards it to the API in development). Roles: shared/roles.ts. */
export const authClient = createAuthClient({
  plugins: [adminClient({ roles: { admin: adminAc, dev: adminAc } })],
});

export type Session = typeof authClient.$Infer.Session;

/** Minimum password length, same as the server (server/src/auth/auth.ts). */
export const MIN_PASSWORD_LENGTH = 12;
