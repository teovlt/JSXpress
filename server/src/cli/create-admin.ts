import { isRole } from "../../../shared/roles.ts";
import { type Auth, MIN_PASSWORD_LENGTH } from "../auth/auth.ts";
import type { Ask } from "./prompt.ts";

/**
 * Creates an account from the terminal (src/scripts/create-admin.ts), `dev` or `admin`. Given the email of an
 * existing account, sets a new password instead and signs that account out everywhere: the way back in after a lost
 * password when no email can be sent.
 * @returns What was done, to print. @throws on a password that is too short or an unknown role.
 */
export const createAdmin = async (auth: Auth, ask: Ask) => {
  const email = (await ask("Email: ")).toLowerCase();
  const context = await auth.$context;
  const existing = await context.internalAdapter.findUserByEmail(email);

  const password = await ask(`${existing ? "New password" : "Password"} (${MIN_PASSWORD_LENGTH}+ characters): `, { hidden: true });
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);

  if (existing) {
    await context.internalAdapter.updatePassword(existing.user.id, await context.password.hash(password));
    await context.internalAdapter.deleteUserSessions(existing.user.id);
    return `Password of ${email} changed. Its open sessions were signed out.`;
  }
  const name = (await ask("Name: ")) || "Admin";
  const role = (await ask("Role, dev or admin (client) [dev]: ")).toLowerCase() || "dev";
  if (!isRole(role)) throw new Error(`Unknown role "${role}": dev or admin`);
  await auth.api.createUser({ body: { email, password, name, role } });
  return `Account ${email} (${role}) created.`;
};
