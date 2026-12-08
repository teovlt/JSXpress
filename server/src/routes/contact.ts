import { type RequestHandler, Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { CONTACT_HONEYPOT, type ContactMessage, contactLimits } from "../../../shared/contact.ts";
import { escapeHtml, type Mailer } from "../email/mailer.ts";

const contactSchema = z.object({
  name: z.string().trim().min(1).max(contactLimits.name),
  email: z.email().max(contactLimits.email),
  message: z.string().trim().min(contactLimits.messageMin).max(contactLimits.message),
});

export const contactEmail = ({ name, email, message }: ContactMessage, siteName: string) => ({
  subject: `[${siteName}] Message from ${name}`,
  text: `${name} <${email}> wrote through the contact form:\n\n${message}\n\nReply to this email to answer them.`,
  html: `<p><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt; wrote through the contact form:</p>
<p style="white-space: pre-wrap">${escapeHtml(message)}</p>
<p style="color: #666">Reply to this email to answer them.</p>`,
});

interface ContactRouterOptions {
  mailer: Mailer;
  /** Where messages go. Unset: they are only logged. */
  to?: string;
  siteName: string;
  /** Messages per visitor IP per hour. */
  limit?: number;
}

/** POST /api/contact: emails the message to CONTACT_EMAIL, with Reply-To set to the visitor. */
export const contactRouter = ({ mailer, to, siteName, limit = 5 }: ContactRouterOptions) => {
  const router = Router();

  const send: RequestHandler = async (req, res) => {
    // Bots fill in every field: they get the same answer as people, and nothing is sent
    if (req.body?.[CONTACT_HONEYPOT]) {
      res.status(202).json({ sent: true });
      return;
    }

    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid message", fields: parsed.error.issues.map((issue) => issue.path.join(".")) });
      return;
    }

    if (!to) {
      console.warn("Contact message received but CONTACT_EMAIL is unset: it was not sent anywhere.", parsed.data);
    } else {
      await mailer.send({ to, replyTo: parsed.data.email, ...contactEmail(parsed.data, siteName) });
    }
    res.status(202).json({ sent: true });
  };

  router.post(
    "/",
    rateLimit({
      windowMs: 60 * 60 * 1000,
      limit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many messages, try again later" },
    }),
    send,
  );
  return router;
};
