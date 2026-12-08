import { vi } from "vitest";

/**
 * Stand-in for @/lib/auth-client, so pages never call the real API:
 *   vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));
 * then give each method the answer the test needs (`vi.mocked(authClient.signIn.email).mockResolvedValue(…)`).
 */
export const authClient = {
  useSession: vi.fn(),
  signIn: { email: vi.fn() },
  signOut: vi.fn(),
  changePassword: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  admin: { listUsers: vi.fn(), createUser: vi.fn(), removeUser: vi.fn() },
};

export const MIN_PASSWORD_LENGTH = 12;

/** A signed-in session with this role, as useSession and the back office's outlet context return it. */
export const sessionAs = (role: "admin" | "dev") => ({
  user: { id: "me", name: "Me", email: "me@example.com", role, createdAt: new Date("2026-01-15") },
  session: { id: "session" },
});

/** What Better Auth's client methods resolve to. */
export const ok = (data: unknown = {}) => ({ data, error: null });
export const failed = (code: string) => ({ data: null, error: { code, status: 400 } });

/** useSession's answer: signed in with this role, signed out (null) or still loading (undefined). */
export const setSession = (role: "admin" | "dev" | null | undefined) => {
  authClient.useSession.mockReturnValue({ data: role ? sessionAs(role) : null, isPending: role === undefined });
};
