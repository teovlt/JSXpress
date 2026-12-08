import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { createAuth } from "./auth/auth.ts";
import { logSeedResult, seedFirstAdmin } from "./auth/seed.ts";
import { createBackupService, scheduleBackups } from "./backups/service.ts";
import { connectDatabase } from "./config/db.ts";
import type { Env } from "./config/env.ts";
import { createMailer } from "./email/mailer.ts";
import { createLegalStore } from "./legal/store.ts";

/**
 * Connects to MongoDB, creates every service from the environment, then listens. index.ts calls it with the real
 * environment; tests call it with their own.
 */
export const startServer = async (env: Env) => {
  const db = await connectDatabase(env.MONGODB_URI);
  const mailer = createMailer({ apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM });
  const auth = createAuth(db, { secret: env.AUTH_SECRET, baseURL: env.SITE_URL, mailer, siteName: env.SITE_NAME });

  logSeedResult(
    await seedFirstAdmin(auth, db, { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, name: env.ADMIN_NAME }),
    env.ADMIN_EMAIL,
  );
  if (!mailer.delivers) console.warn("RESEND_API_KEY is unset: emails are printed here instead of being sent.");
  if (!env.CONTACT_EMAIL) console.warn("CONTACT_EMAIL is unset: contact messages are not sent anywhere.");

  const backups = createBackupService({
    db,
    encryptionKey: env.BACKUP_ENCRYPTION_KEY,
    dir: env.BACKUP_DIR,
    retention: env.BACKUP_RETENTION,
    siteName: env.SITE_NAME,
    mailer,
    emailTo: env.BACKUP_EMAIL,
  });
  const backupJob = scheduleBackups(backups, env.BACKUP_CRON, env.BACKUP_TIMEZONE);
  if (backupJob) console.log(`Backups scheduled (${env.BACKUP_CRON}, ${env.BACKUP_TIMEZONE}), next: ${backupJob.nextRun()?.toISOString()}`);
  else if (!backups.enabled) console.warn("BACKUP_ENCRYPTION_KEY is unset: backups are disabled.");

  const app = createApp({
    auth,
    mailer,
    contact: { to: env.CONTACT_EMAIL, siteName: env.SITE_NAME },
    backups,
    backupSchedule: backupJob ? env.BACKUP_CRON : null,
    legal: createLegalStore(db),
    siteUrl: env.SITE_URL,
    staticDir: env.STATIC_DIR,
    trustProxy: env.TRUST_PROXY,
  });

  const server = await new Promise<Server>((resolve) => {
    const listening = app.listen(env.PORT, () => resolve(listening));
  });
  console.log(`Server listening on http://localhost:${(server.address() as AddressInfo).port} (${env.NODE_ENV})`);

  /** Finishes the requests in flight, stops the schedule and closes MongoDB. */
  const stop = async () => {
    backupJob?.stop();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  };

  return { server, stop };
};
