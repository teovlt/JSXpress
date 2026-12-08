import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { type Auth, createAuth } from "../src/auth/auth.ts";
import { createEncryptedBackup } from "../src/backups/archive.ts";
import { createAdmin } from "../src/cli/create-admin.ts";
import { createPrompt } from "../src/cli/prompt.ts";
import { describeBackup, parseRestoreArgs, resolveBackupPath, restoreBackup } from "../src/cli/restore-backup.ts";
import { useTestDatabase } from "./helpers/database.ts";

const KEY = "a".repeat(64);
const SITE_URL = "http://localhost:5173";
const database = useTestDatabase();

/** A terminal (or a pipe) that the test types into, and what the script printed. */
const terminal = (isTTY: boolean) => {
  const input = Object.assign(new PassThrough(), { isTTY });
  const output = new PassThrough();
  let printed = "";
  output.on("data", (chunk) => {
    printed += String(chunk);
  });
  return { input, output, printed: () => printed };
};

describe("prompt", () => {
  it("reads answers piped in before the questions are asked", async () => {
    const { input, output } = terminal(false);
    input.write("admin@example.com\nsecret\n");
    const prompt = createPrompt(input, output);
    expect(await prompt.ask("Email: ")).toBe("admin@example.com");
    expect(await prompt.ask("Password: ", { hidden: true })).toBe("secret");
    prompt.close();
  });

  it("does not echo a hidden answer typed in a terminal", async () => {
    const { input, output, printed } = terminal(true);
    const prompt = createPrompt(input, output);
    const visible = prompt.ask("Name: ");
    input.write("Jane\r");
    expect(await visible).toBe("Jane");
    const hidden = prompt.ask("Password: ", { hidden: true });
    input.write("my-secret-password\r");
    expect(await hidden).toBe("my-secret-password");
    prompt.close();
    expect(printed()).toContain("Jane");
    expect(printed()).not.toContain("my-secret-password");
  });

  it("fails when the input closes before the answer", async () => {
    const { input, output } = terminal(false);
    const prompt = createPrompt(input, output);
    input.end();
    await expect(prompt.ask("Email: ")).rejects.toThrow("No answer");
  });
});

describe("createAdmin", () => {
  let auth: Auth;
  beforeEach(() => {
    auth = createAuth(database.db, { secret: "x".repeat(32), baseURL: SITE_URL });
  });

  /** Answers the questions in order. */
  const answers =
    (...values: string[]) =>
    async () =>
      values.shift() ?? "";

  const signIn = (email: string, password: string) =>
    request(createApp({ auth })).post("/api/auth/sign-in/email").set("Origin", SITE_URL).send({ email, password });

  it("creates an account of the role asked, who can sign in", async () => {
    expect(await createAdmin(auth, answers("Client@Example.com", "a-long-enough-password", "Client", "Admin"))).toBe(
      "Account client@example.com (admin) created.",
    );
    const res = await signIn("client@example.com", "a-long-enough-password");
    expect(res.body.user).toMatchObject({ name: "Client", role: "admin" });
  });

  it("makes a dev named Admin when name and role are left empty", async () => {
    expect(await createAdmin(auth, answers("me@example.com", "a-long-enough-password", "", ""))).toContain("(dev)");
    expect(await database.db.collection("user").findOne()).toMatchObject({ name: "Admin", role: "dev" });
  });

  it("refuses an unknown role", async () => {
    await expect(createAdmin(auth, answers("me@example.com", "a-long-enough-password", "Me", "owner"))).rejects.toThrow(
      'Unknown role "owner"',
    );
  });

  it("sets a new password for an existing email and signs it out", async () => {
    await createAdmin(auth, answers("client@example.com", "a-long-enough-password", "Client", "admin"));
    const session = String((await signIn("client@example.com", "a-long-enough-password")).headers["set-cookie"]?.[0]);

    expect(await createAdmin(auth, answers("client@example.com", "another-long-password"))).toContain(
      "Password of client@example.com changed",
    );
    expect((await signIn("client@example.com", "another-long-password")).status).toBe(200);
    const res = await request(createApp({ auth })).get("/api/auth/get-session").set("Cookie", session);
    expect(res.body).toBeNull();
  });

  it("refuses a short password", async () => {
    await expect(createAdmin(auth, answers("client@example.com", "short"))).rejects.toThrow("at least 12 characters");
  });
});

describe("restore-backup", () => {
  it("reads its arguments", () => {
    expect(parseRestoreArgs(["file.jxbk", "--check"])).toEqual({ file: "file.jxbk", check: true, replace: false });
    expect(parseRestoreArgs(["--replace", "file.jxbk"])).toEqual({ file: "file.jxbk", check: false, replace: true });
    expect(parseRestoreArgs([]).file).toBeUndefined();
  });

  it("finds the file by path or by name in BACKUP_DIR", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "jsxpress-restore-"));
    const name = "site-2026-12-08T03-00-00Z.jxbk";
    writeFileSync(path.join(dir, name), "x");
    expect(resolveBackupPath(path.join(dir, name), "/elsewhere")).toBe(path.join(dir, name));
    expect(resolveBackupPath(name, dir)).toBe(path.join(dir, name));
    expect(() => resolveBackupPath("site-2026-01-01T00-00-00Z.jxbk", dir)).toThrow(`looked in ${dir} too`);
    expect(() => resolveBackupPath("notes.txt", dir)).toThrow(/^No such file: notes.txt$/);
  });

  it("lists what a backup holds", async () => {
    await database.db.collection("pages").insertMany([{ title: "a" }, { title: "b" }]);
    const { encrypted } = await createEncryptedBackup(database.db, KEY);
    expect(describeBackup(encrypted, KEY)).toEqual(["  pages: 2 documents"]);
  });

  it("restores into an empty database without asking", async () => {
    await database.db.collection("pages").insertOne({ title: "a" });
    const { encrypted } = await createEncryptedBackup(database.db, KEY);
    await database.db.dropDatabase();
    const confirm = async () => "never asked";
    expect(await restoreBackup({ db: database.db, encrypted, key: KEY, replace: false, confirm })).toContain("Restored 1 documents");
  });

  it("asks for the database name before --replace deletes anything", async () => {
    await database.db.collection("pages").insertOne({ title: "a" });
    const { encrypted } = await createEncryptedBackup(database.db, KEY);
    const options = { db: database.db, encrypted, key: KEY, replace: true };

    await expect(restoreBackup({ ...options, confirm: async () => "nope" })).rejects.toThrow("Cancelled");
    expect(await restoreBackup({ ...options, confirm: async () => ` ${database.db.databaseName} ` })).toContain("Restored 1 documents");
  });
});
