import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { emptyLegalInfo, LEGAL_FIELD_MAX } from "../../shared/legal.ts";
import { createApp } from "../src/app.ts";
import { type Auth, createAuth } from "../src/auth/auth.ts";
import { createLegalStore, type LegalStore } from "../src/legal/store.ts";
import { SITE_URL, signedInCookie } from "./helpers/admin-session.ts";
import { useTestDatabase } from "./helpers/database.ts";

const database = useTestDatabase();
let auth: Auth;
let legal: LegalStore;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  auth = createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL });
  legal = createLegalStore(database.db);
  app = createApp({ auth, legal });
});

const details = { ...emptyLegalInfo(), publisherName: "Gîte du Manoir SARL", hostName: "OVH SAS" };

describe("legal information store", () => {
  it("is empty until an admin fills it in", async () => {
    expect(await legal.get()).toEqual(emptyLegalInfo());
  });

  it("keeps what was saved, in the settings collection that backups include", async () => {
    expect(await legal.save(details)).toEqual(details);
    expect(await legal.get()).toEqual(details);
    expect(await database.db.collection("settings").countDocuments()).toBe(1);
  });
});

describe("GET /api/legal", () => {
  it("is public: the legal pages read it", async () => {
    await legal.save(details);
    const res = await request(app).get("/api/legal");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(details);
  });
});

describe("PUT /api/admin/legal", () => {
  it("lets a dev save the details", async () => {
    const cookie = await signedInCookie(auth, app);
    const res = await request(app)
      .put("/api/admin/legal")
      .set("Cookie", cookie)
      .send({ publisherName: "  Gîte du Manoir SARL  ", hostName: "OVH SAS" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual(details);
    expect(await legal.get()).toEqual(details);
  });

  it("refuses unknown fields and values that are too long", async () => {
    const cookie = await signedInCookie(auth, app);
    const res = await request(app)
      .put("/api/admin/legal")
      .set("Cookie", cookie)
      .send({ publisherName: "x".repeat(LEGAL_FIELD_MAX + 1), isAdmin: true });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(expect.arrayContaining(["publisherName", ""]));
  });

  it("refuses visitors without a session", async () => {
    const res = await request(app).put("/api/admin/legal").send(details);
    expect(res.status).toBe(401);
  });

  it("refuses the client's admins: it is the dev's business", async () => {
    const cookie = await signedInCookie(auth, app, { role: "admin" });
    const res = await request(app).put("/api/admin/legal").set("Cookie", cookie).send(details);
    expect(res.status).toBe(403);
  });
});
