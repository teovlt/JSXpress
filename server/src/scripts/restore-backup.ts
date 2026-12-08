import { readFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { createPrompt } from "../cli/prompt.ts";
import { describeBackup, parseRestoreArgs, RESTORE_USAGE, resolveBackupPath, restoreBackup } from "../cli/restore-backup.ts";
import { connectDatabase } from "../config/db.ts";
import { env } from "../config/env.ts";

/**
 * Checks or restores a backup made by the app (see "Backups" in the README):
 *   node src/scripts/restore-backup.ts <file> --check     decrypt it and list what it holds, change nothing
 *   node src/scripts/restore-backup.ts <file>             restore into collections that are empty
 *   node src/scripts/restore-backup.ts <file> --replace   empty the backup's collections first, then restore
 * <file> is a path, or the name of a file in BACKUP_DIR. The key is BACKUP_ENCRYPTION_KEY. The logic lives in src/cli/.
 */
const { file, check, replace } = parseRestoreArgs(process.argv.slice(2));

try {
  if (!file) throw new Error(RESTORE_USAGE);
  const key = env.BACKUP_ENCRYPTION_KEY;
  if (!key) throw new Error("BACKUP_ENCRYPTION_KEY is unset: it is the only key that opens a backup.");
  const filePath = resolveBackupPath(file, env.BACKUP_DIR);
  const encrypted = await readFile(filePath);

  console.log(`${path.basename(filePath)} decrypted. It holds:\n${describeBackup(encrypted, key).join("\n")}`);
  if (!check) {
    const db = await connectDatabase(env.MONGODB_URI);
    const prompt = createPrompt(process.stdin, process.stdout);
    try {
      console.log(await restoreBackup({ db, encrypted, key, replace, confirm: prompt.ask }));
    } finally {
      prompt.close();
      await mongoose.disconnect();
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
