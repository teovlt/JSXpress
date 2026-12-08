import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { type Auth, createAuth } from "../src/auth/auth.ts";
import { seedFirstAdmin } from "../src/auth/seed.ts";
import { useTestDatabase } from "./helpers/database.ts";
import { createFakeMailer } from "./helpers/fake-mailer.ts";

const SITE_URL = "http://localhost:5173";
const admin = { email: "admin@example.com", password: "the-old-long-password", name: "Admin" };
const NEW_PASSWORD = "the-new-long-password";

const database = useTestDatabase();
let auth: Auth;
let app: ReturnType<typeof createApp>;
let sent: ReturnType<typeof createFakeMailer>["sent"];

beforeEach(async () => {
  const fake = createFakeMailer();
  sent = fake.sent;
  auth = createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL, mailer: fake.mailer, siteName: "Demo Site" });
  app = createApp({ auth });
  await seedFirstAdmin(auth, database.db, admin);
});

const post = (path: string, body: object, cookie?: string) => {
  const req = request(app).post(path).set("Origin", SITE_URL).send(body);
  return cookie ? req.set("Cookie", cookie) : req;
};

const requestReset = (email: string) => post("/api/auth/request-password-reset", { email, redirectTo: "/reset-password" });

/** Follows the emailed link like a browser: Better Auth checks it, then sends the visitor to the React page. */
const tokenFromEmail = async () => {
  const link = sent[0]?.text.match(/https?:\/\/\S+/)?.[0] ?? "";
  const res = await request(app).get(link.replace(SITE_URL, ""));
  expect(res.status).toBe(302);
  const target = new URL(res.headers.location ?? "", SITE_URL);
  expect(target.pathname).toBe("/reset-password");
  return target.searchParams.get("token") ?? "";
};

describe("forgot password", () => {
  it("emails a link that leads to the reset page", async () => {
    expect((await requestReset(admin.email)).status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe(admin.email);
    expect(sent[0]?.subject).toBe("[Demo Site] Reset your password");
    expect(sent[0]?.html).toContain("/api/auth/reset-password/");
    expect(await tokenFromEmail()).not.toBe("");
  });

  it("answers the same for an unknown email, and sends nothing", async () => {
    const res = await requestReset("nobody@example.com");
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it("sets the new password, signs the account out everywhere, and works once", async () => {
    const signIn = (password: string) => post("/api/auth/sign-in/email", { email: admin.email, password });
    const oldSession = String((await signIn(admin.password)).headers["set-cookie"]?.[0]);

    await requestReset(admin.email);
    const token = await tokenFromEmail();
    expect((await post("/api/auth/reset-password", { newPassword: NEW_PASSWORD, token })).status).toBe(200);

    expect((await signIn(admin.password)).status).toBe(401);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
    const session = await request(app).get("/api/auth/get-session").set("Cookie", oldSession);
    expect(session.body).toBeNull();

    const again = await post("/api/auth/reset-password", { newPassword: "yet-another-password", token });
    expect(again.status).toBe(400);
    expect(again.body.code).toBe("INVALID_TOKEN");
  });

  it("sends an expired or unknown link back to the page with an error", async () => {
    const res = await request(app).get("/api/auth/reset-password/not-a-token?callbackURL=/reset-password");
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain("/reset-password?error=INVALID_TOKEN");
  });

  it("refuses a new password shorter than 12 characters", async () => {
    await requestReset(admin.email);
    const res = await post("/api/auth/reset-password", { newPassword: "short", token: await tokenFromEmail() });
    expect(res.status).toBe(400);
  });

  it("is turned off without a mailer", async () => {
    const withoutMailer = createApp({ auth: createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL }) });
    const res = await request(withoutMailer)
      .post("/api/auth/request-password-reset")
      .set("Origin", SITE_URL)
      .send({ email: admin.email, redirectTo: "/reset-password" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("RESET_PASSWORD_DISABLED");
  });
});
