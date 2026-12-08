import { existsSync } from "node:fs";
import path from "node:path";
import type { Db } from "mongodb";
import { readArchive, restoreArchive } from "../backups/archive.ts";
import { isBackupFileName } from "../backups/service.ts";

export const RESTORE_USAGE = "Usage: node src/scripts/restore-backup.ts <file> [--check | --replace]";

/** `<file> [--check | --replace]` */
export const parseRestoreArgs = (args: readonly string[]) => ({
  file: args.find((arg) => !arg.startsWith("--")),
  check: args.includes("--check"),
  replace: args.includes("--replace"),
});

/** <file> is a path, or the name of a file in BACKUP_DIR. @throws when neither exists. */
export const resolveBackupPath = (file: string, backupDir: string) => {
  if (existsSync(file)) return file;
  const inBackupDir = path.join(backupDir, file);
  if (existsSync(inBackupDir)) return inBackupDir;
  throw new Error(`No such file: ${file}${isBackupFileName(file) ? ` (looked in ${backupDir} too)` : ""}`);
};

/** What a backup holds, one line per collection. @throws on a wrong key or a damaged file. */
export const describeBackup = (encrypted: Buffer, key: string) =>
  [...readArchive(encrypted, key)].map(([collection, documents]) => `  ${collection}: ${documents.length} documents`);

interface RestoreOptions {
  db: Db;
  encrypted: Buffer;
  key: string;
  replace: boolean;
  /** Asked before --replace deletes anything: the answer must be the database name. */
  confirm: (question: string) => Promise<string>;
}

/** Restores the backup. @returns What was done, to print. @throws when cancelled or when a collection is not empty. */
export const restoreBackup = async ({ db, encrypted, key, replace, confirm }: RestoreOptions) => {
  if (replace) {
    const answer = await confirm(
      `--replace deletes the current documents of these collections in "${db.databaseName}". Type the database name to go on: `,
    );
    if (answer.trim() !== db.databaseName) throw new Error("Cancelled: nothing was changed.");
  }
  const restored = await restoreArchive(db, encrypted, key, { replace });
  const total = Object.values(restored).reduce((sum, count) => sum + count, 0);
  return `Restored ${total} documents into "${db.databaseName}". Restart the app: docker compose restart app`;
};
