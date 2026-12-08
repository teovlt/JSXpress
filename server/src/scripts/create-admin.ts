import mongoose from "mongoose";
import { createAuth } from "../auth/auth.ts";
import { createAdmin } from "../cli/create-admin.ts";
import { createPrompt } from "../cli/prompt.ts";
import { connectDatabase } from "../config/db.ts";
import { env } from "../config/env.ts";

/**
 * Creates a back-office account (dev or admin) from the terminal, so no password has to sit in the environment:
 *   docker compose exec app node src/scripts/create-admin.ts      (production)
 *   pnpm --filter server create-admin                             (development)
 * Given the email of an existing account, it sets a new password instead. The logic lives in src/cli/.
 */
const prompt = createPrompt(process.stdin, process.stdout);
const db = await connectDatabase(env.MONGODB_URI);

try {
  console.log(await createAdmin(createAuth(db, { secret: env.AUTH_SECRET, baseURL: env.SITE_URL }), prompt.ask));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  prompt.close();
  await mongoose.disconnect();
}
