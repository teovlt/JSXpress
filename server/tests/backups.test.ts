import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ObjectId } from "mongodb";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { createAuth } from "../src/auth/auth.ts";
import { seedFirstAdmin } from "../src/auth/seed.ts";
import { createEncryptedBackup, decryptArchive, encryptArchive, readArchive, restoreArchive } from "../src/backups/archive.ts";
import { backupFileName, createBackupService, isBackupFileName, scheduleBackups } from "../src/backups/service.ts";
import { useTestDatabase } from "./helpers/database.ts";
import { createFakeMailer } from "./helpers/fake-mailer.ts";

const KEY = "a".repeat(64);
const OTHER_KEY = "b".repeat(64);

const database = useTestDatabase();

describe("encryption", () => {
  it("gives back exactly what went in", () => {
    const plain = Buffer.from("the whole database");
    expect(decryptArchive(encryptArchive(plain, KEY), KEY)).toEqual(plain);
  });

  it("never stores the data in clear", () => {
    expect(encryptArchive(Buffer.from("secret-password-hash"), KEY).toString()).not.toContain("secret-password-hash");
  });

  it("refuses the wrong key", () => {
    expect(() => decryptArchive(encryptArchive(Buffer.from("x"), KEY), OTHER_KEY)).toThrow(/wrong key/);
  });

  it("detects a single altered byte", () => {
    const encrypted = encryptArchive(Buffer.from("the whole database"), KEY);
    encrypted[encrypted.length - 1] = (encrypted.at(-1) ?? 0) ^ 1;
    expect(() => decryptArchive(encrypted, KEY)).toThrow(/corrupted/);
  });

  it("refuses a key that is not 64 hexadecimal characters", () => {
    expect(() => encryptArchive(Buffer.from("x"), "abc")).toThrow(/64 hexadecimal/);
  });

  it("refuses a file that is not a backup", () => {
    expect(() => decryptArchive(Buffer.from("hello"), KEY)).toThrow(/not a JSXpress backup/);
  });
});

describe("export and restore", () => {
  const seed = async () => {
    const id = new ObjectId();
    const createdAt = new Date("2026-01-02T03:04:05.678Z");
    await database.db.collection("pages").insertOne({ _id: id, title: "Home", createdAt });
    await database.db.collection("messages").insertMany([{ text: "a" }, { text: "b" }]);
    return { id, createdAt };
  };

  it("restores every document with its _id and types", async () => {
    const { id, createdAt } = await seed();
    const { encrypted, documentCount } = await createEncryptedBackup(database.db, KEY);
    expect(documentCount).toBe(3);

    await database.db.dropDatabase();
    expect(await restoreArchive(database.db, encrypted, KEY)).toEqual({ pages: 1, messages: 2 });

    const page = await database.db.collection("pages").findOne({ _id: id });
    expect(page?.createdAt).toEqual(createdAt);
    expect(page?._id).toBeInstanceOf(ObjectId);
  });

  it("leaves out views and system collections, whose documents live elsewhere", async () => {
    await seed();
    await database.db.createCollection("titles", { viewOn: "pages", pipeline: [{ $project: { title: 1 } }] });
    const { encrypted, documentCount } = await createEncryptedBackup(database.db, KEY);
    expect(documentCount).toBe(3);
    expect([...readArchive(encrypted, KEY).keys()].sort()).toEqual(["messages", "pages"]);
  });

  it("backs up and restores an empty database", async () => {
    const { encrypted, documentCount } = await createEncryptedBackup(database.db, KEY);
    expect(documentCount).toBe(0);
    expect(await restoreArchive(database.db, encrypted, KEY)).toEqual({});
  });

  it("refuses to restore over existing documents", async () => {
    await seed();
    const { encrypted } = await createEncryptedBackup(database.db, KEY);
    await expect(restoreArchive(database.db, encrypted, KEY)).rejects.toThrow(/not empty/);
  });

  it("replaces the backup's collections with --replace, and leaves the others alone", async () => {
    await seed();
    const { encrypted } = await createEncryptedBackup(database.db, KEY);
    await database.db.collection("messages").insertOne({ text: "written after the backup" });
    await database.db.collection("unrelated").insertOne({ keep: true });

    await restoreArchive(database.db, encrypted, KEY, { replace: true });
    expect(await database.db.collection("messages").countDocuments()).toBe(2);
    expect(await database.db.collection("unrelated").countDocuments()).toBe(1);
  });
});

describe("backup service", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "jsxpress-backups-"));
  });

  const service = (options: Partial<Parameters<typeof createBackupService>[0]> = {}) =>
    createBackupService({
      db: database.db,
      encryptionKey: KEY,
      dir,
      retention: 3,
      siteName: "Gîte du Manoir",
      mailer: createFakeMailer().mailer,
      ...options,
    });

  it("names files by site and date, safe for any file system", () => {
    const name = backupFileName("Gîte du Manoir", new Date("2026-12-08T03:00:00.123Z"));
    expect(name).toBe("gite-du-manoir-2026-12-08T03-00-00Z.jxbk");
    expect(isBackupFileName(name)).toBe(true);
    expect(isBackupFileName("../../etc/passwd")).toBe(false);
    expect(backupFileName("日本", new Date("2026-12-08T03:00:00Z"))).toBe("site-2026-12-08T03-00-00Z.jxbk");
  });

  it("writes an encrypted file that the key opens", async () => {
    await database.db.collection("pages").insertOne({ title: "Home" });
    const backup = await service().run("manual");
    const content = await service().read(backup.name);
    expect(content).not.toBeNull();
    expect(decryptArchive(content as Buffer, KEY).length).toBeGreaterThan(0);
  });

  it("keeps only the newest BACKUP_RETENTION files", async () => {
    const backups = service();
    for (let day = 1; day <= 5; day++) await backups.run("scheduled", new Date(`2026-12-0${day}T03:00:00Z`));
    expect((await backups.list()).map((file) => file.name)).toEqual([
      "gite-du-manoir-2026-12-05T03-00-00Z.jxbk",
      "gite-du-manoir-2026-12-04T03-00-00Z.jxbk",
      "gite-du-manoir-2026-12-03T03-00-00Z.jxbk",
    ]);
  });

  it("never overwrites a backup made in the same second", async () => {
    const backups = service();
    const now = new Date("2026-12-08T03:00:00Z");
    await backups.run("scheduled", now);
    await backups.run("manual", now);
    expect(await backups.list()).toHaveLength(2);
  });

  it("ignores files that are not backups", async () => {
    writeFileSync(path.join(dir, "notes.txt"), "hello");
    await service().run("manual");
    expect(await service().list()).toHaveLength(1);
    expect(readdirSync(dir)).toContain("notes.txt");
  });

  it("emails a copy when BACKUP_EMAIL is set", async () => {
    const { mailer, sent } = createFakeMailer();
    const backup = await service({ mailer, emailTo: "owner@example.com" }).run("manual");
    expect(backup.emailed).toBe(true);
    expect(sent[0]?.attachments?.[0]?.filename).toBe(backup.name);
  });

  it("keeps the backup when the email copy fails", async () => {
    const backup = await service({ mailer: createFakeMailer({ fails: true }).mailer, emailTo: "owner@example.com" }).run("manual");
    expect(backup.emailed).toBe(false);
    expect(await service().list()).toHaveLength(1);
  });

  it("refuses to run without a key", async () => {
    await expect(service({ encryptionKey: undefined }).run("manual")).rejects.toThrow(/BACKUP_ENCRYPTION_KEY/);
  });

  it("keeps a backup too large to email on the server only", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { mailer, sent } = createFakeMailer();
    const backup = await service({ mailer, emailTo: "owner@example.com", maxEmailedBytes: 10 }).run("manual");
    expect(backup.emailed).toBe(false);
    expect(sent).toHaveLength(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("too large to email"));
  });

  it("lists nothing before the folder exists", async () => {
    expect(await service({ dir: path.join(dir, "not-yet") }).list()).toEqual([]);
  });
});

describe("backup schedule", () => {
  it("does not run without a key or with BACKUP_CRON=off", () => {
    expect(
      scheduleBackups(
        createBackupService({ db: database.db, dir: tmpdir(), retention: 1, siteName: "x", mailer: createFakeMailer().mailer }),
        "0 3 * * *",
        "UTC",
      ),
    ).toBeNull();
    const enabled = createBackupService({
      db: database.db,
      encryptionKey: KEY,
      dir: tmpdir(),
      retention: 1,
      siteName: "x",
      mailer: createFakeMailer().mailer,
    });
    expect(scheduleBackups(enabled, "off", "UTC")).toBeNull();
  });

  it("makes a backup on schedule, and logs a failure instead of crashing", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "jsxpress-cron-"));
    const backups = createBackupService({
      db: database.db,
      encryptionKey: KEY,
      dir,
      retention: 3,
      siteName: "x",
      mailer: createFakeMailer().mailer,
    });
    const job = scheduleBackups(backups, "0 3 * * *", "Europe/Paris");
    expect(job?.nextRun()?.getUTCHours()).toBe(2);
    await job?.trigger();
    expect(await backups.list()).toHaveLength(1);

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(backups, "run").mockRejectedValue(new Error("disk full"));
    await job?.trigger();
    expect(error).toHaveBeenCalledWith("Scheduled backup failed:", expect.any(Error));
    job?.stop();
  });
});

describe("/api/admin/backups", () => {
  const SITE_URL = "http://localhost:5173";
  const admin = { email: "admin@example.com", password: "a-long-enough-password" };

  const setup = async ({ disabled = false } = {}) => {
    const dir = mkdtempSync(path.join(tmpdir(), "jsxpress-backups-"));
    const auth = createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL });
    const backups = createBackupService({
      db: database.db,
      encryptionKey: disabled ? undefined : KEY,
      dir,
      retention: 3,
      siteName: "Acme",
      mailer: createFakeMailer().mailer,
    });
    const app = createApp({ auth, backups, isDatabaseReady: () => true });
    await seedFirstAdmin(auth, database.db, admin);
    const signIn = await request(app).post("/api/auth/sign-in/email").set("Origin", SITE_URL).send(admin);
    return { app, cookie: signIn.headers["set-cookie"]?.[0] as string };
  };

  it("is closed to visitors", async () => {
    const { app } = await setup();
    expect((await request(app).get("/api/admin/backups")).status).toBe(401);
    expect((await request(app).post("/api/admin/backups")).status).toBe(401);
  });

  it("says when backups are disabled", async () => {
    const { app, cookie } = await setup({ disabled: true });
    const res = await request(app).post("/api/admin/backups").set("Cookie", cookie);
    expect(res.status).toBe(409);
  });

  it("lets a dev make, list and download a backup", async () => {
    const { app, cookie } = await setup();
    const made = await request(app).post("/api/admin/backups").set("Cookie", cookie).set("Origin", SITE_URL);
    expect(made.status).toBe(201);

    const listed = await request(app).get("/api/admin/backups").set("Cookie", cookie);
    expect(listed.body.enabled).toBe(true);
    expect(listed.body.backups.map((file: { name: string }) => file.name)).toEqual([made.body.name]);

    const downloaded = await request(app).get(`/api/admin/backups/${made.body.name}`).set("Cookie", cookie).buffer(true);
    expect(downloaded.status).toBe(200);
    expect(downloaded.headers["content-disposition"]).toContain(made.body.name);
    // The admin account itself is in the backup, readable with the key only
    expect(decryptArchive(downloaded.body as Buffer, KEY).length).toBeGreaterThan(0);
  });

  it("refuses names outside the backup folder", async () => {
    const { app, cookie } = await setup();
    const res = await request(app).get("/api/admin/backups/..%2F..%2Fpackage.json").set("Cookie", cookie);
    expect(res.status).toBe(404);
  });
});
