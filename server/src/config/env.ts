import { z } from "zod";

/**
 * Every setting the server reads, validated once at startup: a missing or malformed value stops the boot with a
 * readable message instead of failing later. See .env.example at the repository root for what each one does.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().startsWith("mongodb", "must be a MongoDB connection string").default("mongodb://localhost:27017/jsxpress"),
  /** Folder of the built front-end (Vite's dist). Unset in development, where Vite serves it. */
  STATIC_DIR: z.string().optional(),
  /** Number of reverse proxies in front of the app (Traefik on Dokploy: 1), so req.ip is the visitor's. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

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
