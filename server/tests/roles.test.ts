import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { canManageRole, isDev, isRole } from "../../shared/roles.ts";
import { createApp } from "../src/app.ts";
import { type Auth, createAuth } from "../src/auth/auth.ts";
import { SITE_URL, signedInCookie } from "./helpers/admin-session.ts";
import { useTestDatabase } from "./helpers/database.ts";

const database = useTestDatabase();
let auth: Auth;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  auth = createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL });
  app = createApp({ auth });
});

const post = (path: string, body: object, cookie: string) =>
  request(app).post(path).set("Origin", SITE_URL).set("Cookie", cookie).send(body);

const newAccount = (role?: string, extra: object = {}) => ({
  email: `${role ?? "default"}-${Math.random().toString(36).slice(2)}@example.com`,
  password: "a-long-enough-password",
  name: "New",
  ...(role ? { role } : {}),
  ...extra,
});

const idOf = async (email: string) => String((await database.db.collection("user").findOne({ email }))?._id);

describe("role rules", () => {
  it("knows the two roles", () => {
    expect(isRole("dev")).toBe(true);
    expect(isRole("user")).toBe(false);
    expect(isDev("dev")).toBe(true);
    expect(isDev(undefined)).toBe(false);
  });

  it("lets a dev manage every role and an admin only admins", () => {
    expect(canManageRole("dev", "dev")).toBe(true);
    expect(canManageRole("dev", "admin")).toBe(true);
    expect(canManageRole("admin", "admin")).toBe(true);
    expect(canManageRole("admin", "dev")).toBe(false);
    expect(canManageRole("dev", "user")).toBe(false);
  });
});

describe("a dev", () => {
  it("creates admins (the default) and devs", async () => {
    const cookie = await signedInCookie(auth, app, { email: "dev@example.com" });
    const admin = await post("/api/auth/admin/create-user", newAccount(), cookie);
    expect(admin.body.user.role).toBe("admin");
    const dev = await post("/api/auth/admin/create-user", newAccount("dev"), cookie);
    expect(dev.body.user.role).toBe("dev");
  });

  it("removes a client's admin", async () => {
    const cookie = await signedInCookie(auth, app, { email: "dev@example.com" });
    await auth.api.createUser({ body: { email: "client@example.com", password: "a-long-enough-password", name: "Client", role: "admin" } });
    const res = await post("/api/auth/admin/remove-user", { userId: await idOf("client@example.com") }, cookie);
    expect(res.status).toBe(200);
  });
});

describe("a client's admin", () => {
  let cookie: string;
  beforeEach(async () => {
    cookie = await signedInCookie(auth, app, { email: "client@example.com", role: "admin" });
  });

  it("creates other admins", async () => {
    const res = await post("/api/auth/admin/create-user", newAccount("admin"), cookie);
    expect(res.status).toBe(200);
  });

  it("cannot create a dev, however the role is sent", async () => {
    for (const account of [newAccount("dev"), newAccount(undefined, { data: { role: "dev" } })]) {
      const res = await post("/api/auth/admin/create-user", account, cookie);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("ROLE_NOT_ALLOWED");
    }
    expect(await database.db.collection("user").countDocuments({ role: "dev" })).toBe(0);
  });

  it("cannot remove a dev, but can remove another admin", async () => {
    await auth.api.createUser({ body: { email: "dev@example.com", password: "a-long-enough-password", name: "Dev", role: "dev" } });
    await auth.api.createUser({ body: { email: "other@example.com", password: "a-long-enough-password", name: "Other", role: "admin" } });

    const dev = await post("/api/auth/admin/remove-user", { userId: await idOf("dev@example.com") }, cookie);
    expect(dev.status).toBe(403);
    const other = await post("/api/auth/admin/remove-user", { userId: await idOf("other@example.com") }, cookie);
    expect(other.status).toBe(200);
  });

  it("gets the plugin's own answer for an account that does not exist", async () => {
    const res = await post("/api/auth/admin/remove-user", { userId: "000000000000000000000000" }, cookie);
    expect(res.status).toBe(404);
  });
});

describe("closed account endpoints", () => {
  it("cannot change a role, a password, or act as someone else, even as a dev", async () => {
    const cookie = await signedInCookie(auth, app, { email: "dev@example.com" });
    const userId = await idOf("dev@example.com");
    for (const [path, body] of [
      ["/api/auth/admin/set-role", { userId, role: "admin" }],
      ["/api/auth/admin/set-user-password", { userId, newPassword: "another-long-password" }],
      ["/api/auth/admin/impersonate-user", { userId }],
    ] as const) {
      const res = await post(path, body, cookie);
      expect(res.status, path).toBe(404);
      expect(res.body.code).toBe("NOT_AVAILABLE");
    }
  });

  it("leaves signed-out visitors to the plugin, which refuses them", async () => {
    const res = await request(app).post("/api/auth/admin/create-user").set("Origin", SITE_URL).send(newAccount("dev"));
    expect(res.status).toBe(401);
  });
});
