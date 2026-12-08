import { Resend } from "resend";

export interface Email {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer }[];
}

export interface Mailer {
  /** True when emails really leave the server (Resend is configured). */
  readonly delivers: boolean;
  send: (email: Email) => Promise<void>;
}

interface MailerOptions {
  apiKey?: string;
  /** "Site name <hello@example.com>": the domain must be verified in Resend. */
  from: string;
}

/**
 * Sends through Resend. Without RESEND_API_KEY (development), emails are printed in the server's logs instead, so
 * every form works before any account exists.
 */
export const createMailer = ({ apiKey, from }: MailerOptions): Mailer => {
  if (!apiKey) {
    return {
      delivers: false,
      send: async ({ to, subject, text, replyTo, attachments }) => {
        const attached = attachments?.length ? `\nAttachments: ${attachments.map((a) => a.filename).join(", ")}` : "";
        console.log(
          `\n--- Email not sent (RESEND_API_KEY is unset) ---\nTo: ${to}\nReply-To: ${replyTo ?? "-"}\nSubject: ${subject}\n\n${text}${attached}\n---\n`,
        );
      },
    };
  }

  const resend = new Resend(apiKey);
  return {
    delivers: true,
    send: async ({ to, subject, text, html, replyTo, attachments }) => {
      const { error } = await resend.emails.send({ from, to, subject, text, html, replyTo, attachments });
      if (error) throw new Error(`Resend refused the email: ${error.message}`);
    },
  };
};

const htmlEscapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text that a visitor typed before it goes into an email's HTML. */
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => htmlEscapes[char] as string);
