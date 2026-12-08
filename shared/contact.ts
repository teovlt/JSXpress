/**
 * The contact form's fields and limits, shared by the form (maxLength…) and the server's validation.
 * Plain values only: this file is also read by the server, which runs it without the front-end's dependencies.
 */
export const contactLimits = {
  name: 100,
  email: 254,
  message: 5000,
  /** Below this, a message is most likely empty or spam. */
  messageMin: 10,
} as const;

/** A field hidden from people with CSS: only bots fill it in. A filled honeypot gets a fake success. */
export const CONTACT_HONEYPOT = "website";

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
}
