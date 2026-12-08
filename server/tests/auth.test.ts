import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { type Auth, createAuth } from "../src/auth/auth.ts";
import { logSeedResult, seedFirstAdmin } from "../src/auth/seed.ts";
import { useTestDatabase } from "./helpers/database.ts";

const SITE_URL = "http://localhost:5173";
const admin = { email: "admin@example.com", password: "a-long-enough-password", name: "Admin" };

const database = useTestDatabase();
let auth: Auth;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  auth = createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL });
  app = createApp({ auth, isDatabaseReady: () => true });
});

/** Better Auth refuses requests that do not come from the site's own origin. */
const post = (path: string, body: object, cookie?: string) => {
  const req = request(app).post(path).set("Origin", SITE_URL).send(body);
  return cookie ? req.set("Cookie", cookie) : req;
};

const signIn = async (email: string, password: string) => {
  const res = await post("/api/auth/sign-in/email", { email, password });
  return { res, cookie: res.headers["set-cookie"]?.[0] };
};

describe("first admin seed", () => {
  it("creates the first account, a dev, when the database has no user", async () => {
    expect(await seedFirstAdmin(auth, database.db, admin)).toBe("created");
    const { res } = await signIn(admin.email, admin.password);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("dev");
  });

  it("names the first account Dev when ADMIN_NAME is unset", async () => {
    await seedFirstAdmin(auth, database.db, { email: admin.email, password: admin.password });
    expect((await database.db.collection("user").findOne())?.name).toBe("Dev");
  });

  it("says in the logs what the seed did", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    logSeedResult("created", admin.email);
    expect(log).toHaveBeenCalledWith(expect.stringContaining(admin.email));
    logSeedResult("not-configured");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("ADMIN_EMAIL"));
    logSeedResult("users-exist");
    expect(log).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("never runs again once a user exists, even with other credentials", async () => {
    await seedFirstAdmin(auth, database.db, admin);
    expect(await seedFirstAdmin(auth, database.db, { ...admin, email: "other@example.com" })).toBe("users-exist");
    expect(await database.db.collection("user").countDocuments()).toBe(1);
  });

  it("does nothing without credentials", async () => {
    expect(await seedFirstAdmin(auth, database.db, {})).toBe("not-configured");
    expect(await database.db.collection("user").countDocuments()).toBe(0);
  });
});

describe("accounts", () => {
  it("has no public sign-up", async () => {
    const res = await post("/api/auth/sign-up/email", {
      email: "visitor@example.com",
      password: "a-long-enough-password",
      name: "Visitor",
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await database.db.collection("user").countDocuments()).toBe(0);
  });

  it("refuses a wrong password", async () => {
    await seedFirstAdmin(auth, database.db, admin);
    const { res } = await signIn(admin.email, "not-the-password");
    expect(res.status).toBe(401);
  });

  it("keeps the user list for signed-in admins", async () => {
    const res = await request(app).get("/api/auth/admin/list-users").set("Origin", SITE_URL);
    expect(res.status).toBe(401);
  });

  it("lets an admin create another admin, who can then sign in", async () => {
    await seedFirstAdmin(auth, database.db, admin);
    const { cookie } = await signIn(admin.email, admin.password);

    const colleague = { email: "client@example.com", password: "another-long-password", name: "Client" };
    const created = await post("/api/auth/admin/create-user", colleague, cookie);
    expect(created.status).toBe(200);
    expect(created.body.user.role).toBe("admin");

    const { res } = await signIn(colleague.email, colleague.password);
    expect(res.status).toBe(200);
  });

  it("refuses passwords shorter than 12 characters", async () => {
    await seedFirstAdmin(auth, database.db, admin);
    const { cookie } = await signIn(admin.email, admin.password);
    const res = await post("/api/auth/change-password", { currentPassword: admin.password, newPassword: "short" }, cookie);
    expect(res.status).toBe(400);
  });
});
