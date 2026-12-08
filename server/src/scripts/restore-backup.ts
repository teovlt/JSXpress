import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import mongoose from "mongoose";
import { readArchive, restoreArchive } from "../backups/archive.ts";
import { isBackupFileName } from "../backups/service.ts";
import { connectDatabase } from "../config/db.ts";
import { env } from "../config/env.ts";

/**
 * Checks or restores a backup made by the app (see "Backups" in the README):
 *   node src/scripts/restore-backup.ts <file> --check     decrypt it and list what it holds, change nothing
 *   node src/scripts/restore-backup.ts <file>             restore into collections that are empty
 *   node src/scripts/restore-backup.ts <file> --replace   empty the backup's collections first, then restore
 * <file> is a path, or the name of a file in BACKUP_DIR. The key is BACKUP_ENCRYPTION_KEY.
 */

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const check = args.includes("--check");
const replace = args.includes("--replace");

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const name = file ?? fail("Usage: node src/scripts/restore-backup.ts <file> [--check | --replace]");
const key = env.BACKUP_ENCRYPTION_KEY ?? fail("BACKUP_ENCRYPTION_KEY is unset: it is the only key that opens a backup.");
const filePath = existsSync(name) ? name : path.join(env.BACKUP_DIR, name);
if (!existsSync(filePath)) fail(`No such file: ${name}${isBackupFileName(name) ? ` (looked in ${env.BACKUP_DIR} too)` : ""}`);

const encrypted = await readFile(filePath);
const readOrFail = () => {
  try {
    return readArchive(encrypted, key);
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
};
const collections = readOrFail();

console.log(`${path.basename(filePath)} decrypted. It holds:`);
for (const [collection, documents] of collections) console.log(`  ${collection}: ${documents.length} documents`);
if (check) process.exit(0);

const db = await connectDatabase(env.MONGODB_URI);
try {
  if (replace) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(
      `--replace deletes the current documents of these collections in "${db.databaseName}". Type the database name to go on: `,
    );
    rl.close();
    if (answer.trim() !== db.databaseName) fail("Cancelled: nothing was changed.");
  }
  const restored = await restoreArchive(db, encrypted, key, { replace });
  const total = Object.values(restored).reduce((sum, count) => sum + count, 0);
  console.log(`Restored ${total} documents into "${db.databaseName}". Restart the app: docker compose restart app`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
