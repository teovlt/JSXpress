import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Talks to /api/auth on the same origin (Vite forwards it to the API in development). */
export const authClient = createAuthClient({
  plugins: [adminClient()],
});

/** Minimum password length, same as the server (server/src/auth/auth.ts). */
export const MIN_PASSWORD_LENGTH = 12;
