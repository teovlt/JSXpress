import { createInterface } from "node:readline";
import mongoose from "mongoose";
import { createAuth, MIN_PASSWORD_LENGTH } from "../auth/auth.ts";
import { connectDatabase } from "../config/db.ts";
import { env } from "../config/env.ts";

/**
 * Creates an admin from the terminal, so no password has to sit in the environment:
 *   docker compose exec app node src/scripts/create-admin.ts      (production)
 *   pnpm --filter server create-admin                             (development)
 * Given the email of an existing account, it sets a new password instead: the way back in after a lost password.
 */

// One interface for the whole script: a second one would lose the answers already piped in
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
rl.setPrompt("");
let muted = false;
// Echo nothing while a password is typed
const output = rl as unknown as { _writeToOutput: (text: string) => void };
const writeToOutput = output._writeToOutput.bind(rl);
output._writeToOutput = (text) => {
  if (!muted) writeToOutput(text);
};

// Lines typed (or piped) before a question is asked wait in the iterator's buffer instead of being lost
const lines = rl[Symbol.asyncIterator]();

const ask = async (question: string, { hidden = false } = {}) => {
  process.stdout.write(question);
  muted = hidden;
  const { value, done } = await lines.next();
  muted = false;
  if (done) throw new Error("No answer: the input was closed");
  if (hidden) process.stdout.write("\n");
  return String(value).trim();
};

const db = await connectDatabase(env.MONGODB_URI);
const auth = createAuth(db, { secret: env.AUTH_SECRET, baseURL: env.SITE_URL });

try {
  const email = (await ask("Email: ")).toLowerCase();
  const context = await auth.$context;
  const existing = await context.internalAdapter.findUserByEmail(email);

  const password = await ask(`${existing ? "New password" : "Password"} (${MIN_PASSWORD_LENGTH}+ characters): `, { hidden: true });
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);

  if (existing) {
    await context.internalAdapter.updatePassword(existing.user.id, await context.password.hash(password));
    await context.internalAdapter.deleteUserSessions(existing.user.id);
    console.log(`Password of ${email} changed. Its open sessions were signed out.`);
  } else {
    const name = (await ask("Name: ")) || "Admin";
    await auth.api.createUser({ body: { email, password, name, role: "admin" } });
    console.log(`Admin ${email} created.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  rl.close();
  await mongoose.disconnect();
}
