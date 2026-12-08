import type { Email, Mailer } from "../../src/email/mailer.ts";

/** Keeps the emails instead of sending them, so tests can read what would have gone out. */
export const createFakeMailer = ({ fails = false } = {}) => {
  const sent: Email[] = [];
  const mailer: Mailer = {
    delivers: true,
    send: async (email) => {
      if (fails) throw new Error("Resend is down");
      sent.push(email);
    },
  };
  return { mailer, sent };
};
