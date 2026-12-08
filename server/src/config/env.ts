import { z } from "zod";
import { MIN_PASSWORD_LENGTH } from "../auth/auth.ts";

/**
 * Every setting the server reads, validated once at startup: a missing or malformed value stops the boot with a
 * readable message instead of failing later. See .env.example at the repository root for what each one does.
 */
const DEV_AUTH_SECRET = "development-only-secret-never-use-in-production";

const optionalString = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    /** 0 picks a free port (the tests use it). */
    PORT: z.coerce.number().int().min(0).default(3000),
    MONGODB_URI: z.string().startsWith("mongodb", "must be a MongoDB connection string").default("mongodb://localhost:27017/jsxpress"),
    /** Folder of the built front-end (Vite's dist). Unset in development, where Vite serves it. */
    STATIC_DIR: optionalString,
    /** Number of reverse proxies in front of the app (Traefik on Dokploy: 1), so req.ip is the visitor's. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    /** Public URL of the site, without a trailing slash. Sign-in requests from any other origin are refused. */
    SITE_URL: optionalString.pipe(
      z
        .url()
        .transform((url) => url.replace(/\/+$/, ""))
        .optional(),
    ),
    /** Signs the session cookies. */
    AUTH_SECRET: optionalString.pipe(z.string().min(32, "must be at least 32 characters (openssl rand -hex 32)").optional()),

    /** Shown in email subjects and backup file names. */
    SITE_NAME: z.string().trim().min(1).default("JSXpress"),

    /** Emails (contact form, backup copies). Without a key they are printed in the logs instead. */
    RESEND_API_KEY: optionalString,
    /** Sender, on a domain verified in Resend. onboarding@resend.dev only delivers to your own Resend address. */
    MAIL_FROM: z.string().trim().min(3).default("JSXpress <onboarding@resend.dev>"),
    /** Inbox that receives the contact form's messages. */
    CONTACT_EMAIL: optionalString.pipe(z.email().optional()),

    /** 64 hexadecimal characters (openssl rand -hex 32). Without it, a backup cannot be read: keep a copy off the server. */
    BACKUP_ENCRYPTION_KEY: optionalString.pipe(
      z
        .string()
        .regex(/^[0-9a-fA-F]{64}$/, "must be 64 hexadecimal characters (openssl rand -hex 32)")
        .optional(),
    ),
    BACKUP_DIR: z.string().trim().min(1).default("./backups"),
    /** When the automatic backup runs, in cron syntax ("0 3 * * *": every night at 3:00). "off" disables it. */
    BACKUP_CRON: z.string().trim().min(1).default("0 3 * * *"),
    BACKUP_TIMEZONE: z.string().trim().min(1).default("Europe/Paris"),
    /** Number of backups kept on the server; older ones are deleted after each new one. */
    BACKUP_RETENTION: z.coerce.number().int().min(1).default(14),
    /** Also email each backup there (needs Resend): a copy that survives the server. */
    BACKUP_EMAIL: optionalString.pipe(z.email().optional()),

    /** First admin, created at startup while the database has no user (see auth/seed.ts). */
    ADMIN_EMAIL: optionalString.pipe(z.email().optional()),
    ADMIN_PASSWORD: optionalString.pipe(
      z.string().min(MIN_PASSWORD_LENGTH, `must be at least ${MIN_PASSWORD_LENGTH} characters`).optional(),
    ),
    ADMIN_NAME: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    // Development defaults would be unsafe or wrong on a real server
    if (!env.SITE_URL) ctx.addIssue({ code: "custom", path: ["SITE_URL"], message: "is required in production (https://example.com)" });
    if (!env.AUTH_SECRET)
      ctx.addIssue({ code: "custom", path: ["AUTH_SECRET"], message: "is required in production (openssl rand -hex 32)" });
    if (!env.BACKUP_ENCRYPTION_KEY)
      ctx.addIssue({ code: "custom", path: ["BACKUP_ENCRYPTION_KEY"], message: "is required in production (openssl rand -hex 32)" });
  })
  .transform((env) => ({
    ...env,
    // Vite's dev server, which forwards /api to this server
    SITE_URL: env.SITE_URL ?? "http://localhost:5173",
    AUTH_SECRET: env.AUTH_SECRET ?? DEV_AUTH_SECRET,
  }));

export type Env = z.infer<typeof schema>;

export const parseEnv = (source: NodeJS.ProcessEnv): Env => {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
};

export const env = parseEnv(process.env);
