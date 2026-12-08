/**
 * The two kinds of back-office accounts:
 * - `dev`, the developer who builds and hosts the site: every page, including the legal information and the backups;
 * - `admin`, the client: the accounts page (and the content pages a real site adds), nothing technical.
 * The server enforces this; the back office only hides what an account cannot use.
 */
export const roles = ["admin", "dev"] as const;

export type Role = (typeof roles)[number];

export const isRole = (value: unknown): value is Role => roles.includes(value as Role);

export const isDev = (role: string | null | undefined) => role === "dev";

/** Whether an account can create or remove an account of `target` role: a dev any, an admin only admins. */
export const canManageRole = (actorRole: string | null | undefined, target: string | null | undefined) =>
  isRole(target) && (isDev(actorRole) || target === "admin");
