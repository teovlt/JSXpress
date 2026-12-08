import request from "supertest";
import type { Role } from "../../../shared/roles.ts";
import type { createApp } from "../../src/app.ts";
import type { Auth } from "../../src/auth/auth.ts";

export const SITE_URL = "http://localhost:5173";

/** Creates an account (role "dev" unless told otherwise) and returns its session cookie. */
export const signedInCookie = async (
  auth: Auth,
  app: ReturnType<typeof createApp>,
  { email = "admin@example.com", password = "a-long-enough-password", role = "dev" as Role } = {},
) => {
  await auth.api.createUser({ body: { email, password, name: "Test", role } });
  const res = await request(app).post("/api/auth/sign-in/email").set("Origin", SITE_URL).send({ email, password });
  return String(res.headers["set-cookie"]?.[0]);
};
