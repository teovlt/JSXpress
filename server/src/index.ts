import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { createAuth } from "./auth/auth.ts";
import { logSeedResult, seedFirstAdmin } from "./auth/seed.ts";
import { createBackupService, scheduleBackups } from "./backups/service.ts";
import { connectDatabase } from "./config/db.ts";
import { env } from "./config/env.ts";
import { createMailer } from "./email/mailer.ts";

const db = await connectDatabase(env.MONGODB_URI);
const auth = createAuth(db, { secret: env.AUTH_SECRET, baseURL: env.SITE_URL });
const mailer = createMailer({ apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM });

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
  staticDir: env.STATIC_DIR,
  trustProxy: env.TRUST_PROXY,
});
const server = app.listen(env.PORT, () => {
  console.log(`Server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

// docker stop sends SIGTERM: finish the requests in flight and close MongoDB cleanly
const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  backupJob?.stop();
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
