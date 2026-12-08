import type { Db } from "mongodb";
import type { Auth } from "./auth.ts";

interface FirstAdmin {
  email?: string;
  password?: string;
  name?: string;
}

export type SeedResult = "created" | "users-exist" | "not-configured";

/**
 * Creates the first account (role `dev`) at startup from ADMIN_EMAIL / ADMIN_PASSWORD, only while the database has no user at all:
 * it never runs again once someone exists, whatever the variables say. Safe on every boot and every redeploy.
 */
export const seedFirstAdmin = async (auth: Auth, db: Db, { email, password, name }: FirstAdmin): Promise<SeedResult> => {
  if (await db.collection("user").findOne({}, { projection: { _id: 1 } })) return "users-exist";
  if (!email || !password) return "not-configured";

  // The first account is the developer's, who deploys the site; the client's accounts are created from /admin
  await auth.api.createUser({ body: { email, password, name: name || "Dev", role: "dev" } });
  return "created";
};

export const logSeedResult = (result: SeedResult, email?: string) => {
  if (result === "created") {
    console.log(`First account (dev) created: ${email}. Sign in at /login, then change its password and remove ADMIN_PASSWORD.`);
  } else if (result === "not-configured") {
    console.warn(
      "No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart, or run: docker compose exec app node src/scripts/create-admin.ts",
    );
  }
};
