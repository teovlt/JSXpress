import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Cron } from "croner";
import type { Db } from "mongodb";
import type { Mailer } from "../email/mailer.ts";
import { createEncryptedBackup } from "./archive.ts";

export interface BackupFile {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

export type BackupTrigger = "scheduled" | "manual";

interface BackupServiceOptions {
  db: Db;
  /** Unset: backups are disabled (development without a key). */
  encryptionKey?: string;
  dir: string;
  retention: number;
  siteName: string;
  mailer: Mailer;
  /** Also email each backup there: a copy that survives the server. */
  emailTo?: string;
  /** Larger backups stay on the server only. */
  maxEmailedBytes?: number;
}

/** Resend refuses more than 40 MB once base64-encoded: stay well under it. */
export const MAX_EMAILED_BYTES = 25 * 1024 * 1024;

/** "jsxpress-2026-12-08T03-00-00Z.jxbk": sorts by date, safe in any file system and URL. */
const FILE_PATTERN = /^[a-z0-9-]+-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z(-\d+)?\.jxbk$/;

const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "site";

export const backupFileName = (siteName: string, date: Date) =>
  `${slugify(siteName)}-${date
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replaceAll(":", "-")}.jxbk`;

export const isBackupFileName = (name: string) => FILE_PATTERN.test(name);

const formatSize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

/**
 * Encrypted backups of the whole database, written to BACKUP_DIR (a Docker volume), the oldest deleted beyond
 * BACKUP_RETENTION. Optionally emailed too. Restoring: src/scripts/restore-backup.ts.
 */
export const createBackupService = ({
  db,
  encryptionKey,
  dir,
  retention,
  siteName,
  mailer,
  emailTo,
  maxEmailedBytes = MAX_EMAILED_BYTES,
}: BackupServiceOptions) => {
  const list = async (): Promise<BackupFile[]> => {
    let names: string[];
    try {
      names = await readdir(dir);
    } catch {
      return [];
    }
    const files = await Promise.all(
      names.filter(isBackupFileName).map(async (name) => {
        const info = await stat(path.join(dir, name));
        return { name, sizeBytes: info.size, createdAt: info.mtime.toISOString() };
      }),
    );
    return files.sort((a, b) => b.name.localeCompare(a.name));
  };

  const prune = async () => {
    const files = await list();
    for (const file of files.slice(retention)) await rm(path.join(dir, file.name));
  };

  /** The file's content, or null for an unknown or malformed name (never a path outside BACKUP_DIR). */
  const read = async (name: string) => {
    if (!isBackupFileName(name)) return null;
    try {
      return await readFile(path.join(dir, name));
    } catch {
      return null;
    }
  };

  /** Makes a backup now. @throws when backups are disabled or the export fails. */
  const run = async (trigger: BackupTrigger, now = new Date()): Promise<BackupFile & { documentCount: number; emailed: boolean }> => {
    if (!encryptionKey) throw new Error("Backups are disabled: BACKUP_ENCRYPTION_KEY is unset");
    const { encrypted, documentCount } = await createEncryptedBackup(db, encryptionKey);

    await mkdir(dir, { recursive: true });
    let name = backupFileName(siteName, now);
    // Two backups in the same second (a click right after the schedule): never overwrite one
    for (let i = 1; (await read(name)) !== null; i++) name = name.replace(/(-\d+)?\.jxbk$/, `-${i}.jxbk`);
    await writeFile(path.join(dir, name), encrypted, { mode: 0o600 });
    await prune();

    let emailed = false;
    if (emailTo && mailer.delivers) {
      if (encrypted.length > maxEmailedBytes) {
        console.warn(`Backup ${name} is too large to email (${formatSize(encrypted.length)}): kept on the server only`);
      } else {
        try {
          await mailer.send({
            to: emailTo,
            subject: `[${siteName}] Backup ${name}`,
            text: `Encrypted backup of the ${siteName} database (${documentCount} documents, ${formatSize(encrypted.length)}).\nOnly BACKUP_ENCRYPTION_KEY can open it: see "Backups" in the README.`,
            html: `<p>Encrypted backup of the ${siteName} database (${documentCount} documents, ${formatSize(encrypted.length)}).</p><p>Only BACKUP_ENCRYPTION_KEY can open it: see "Backups" in the README.</p>`,
            attachments: [{ filename: name, content: encrypted }],
          });
          emailed = true;
        } catch (error) {
          // The file is safe on the server: the email copy failing must not fail the backup
          console.error(`Backup ${name} saved, but emailing it failed:`, error);
        }
      }
    }

    console.log(`Backup ${name} (${trigger}): ${documentCount} documents, ${formatSize(encrypted.length)}${emailed ? ", emailed" : ""}`);
    return { name, sizeBytes: encrypted.length, createdAt: now.toISOString(), documentCount, emailed };
  };

  return { enabled: Boolean(encryptionKey), emailsCopies: Boolean(emailTo && mailer.delivers), list, read, run };
};

export type BackupService = ReturnType<typeof createBackupService>;

/** Runs the backup on BACKUP_CRON. Returns null when there is no schedule ("off") or backups are disabled. */
export const scheduleBackups = (service: BackupService, cron: string, timezone: string) => {
  if (!service.enabled || cron === "off") return null;
  return new Cron(cron, { timezone, protect: true, catch: (error) => console.error("Scheduled backup failed:", error) }, async () => {
    await service.run("scheduled");
  });
};
