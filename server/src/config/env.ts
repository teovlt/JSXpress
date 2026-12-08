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
    PORT: z.coerce.number().int().positive().default(3000),
    MONGODB_URI: z.string().startsWith("mongodb", "must be a MongoDB connection string").default("mongodb://localhost:27017/jsxpress"),
    /** Folder of the built front-end (Vite's dist). Unset in development, where Vite serves it. */
    STATIC_DIR: optionalString,
    /** Number of reverse proxies in front of the app (Traefik on Dokploy: 1), so req.ip is the visitor's. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    /** Public URL of the site, without a trailing slash. Sign-in requests from any other origin are refused. */
    SITE_URL: z
      .url()
      .transform((url) => url.replace(/\/+$/, ""))
      .optional(),
    /** Signs the session cookies. */
    AUTH_SECRET: z.string().min(32, "must be at least 32 characters (openssl rand -hex 32)").optional(),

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
