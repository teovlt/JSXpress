import { afterEach, describe, expect, it, vi } from "vitest";
import { createMailer, escapeHtml } from "../src/email/mailer.ts";

const resendSend = vi.fn();

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resendSend };
  },
}));

afterEach(() => {
  resendSend.mockReset();
});

const email = { to: "owner@example.com", subject: "Hello", text: "Plain text", html: "<p>HTML</p>" };

describe("without RESEND_API_KEY", () => {
  it("prints the email in the logs instead of sending it", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const mailer = createMailer({ from: "Site <hello@example.com>" });
    expect(mailer.delivers).toBe(false);

    await mailer.send(email);
    expect(log.mock.calls[0]?.[0]).toContain("Email not sent");
    expect(log.mock.calls[0]?.[0]).toContain("Reply-To: -");

    await mailer.send({ ...email, replyTo: "jane@example.com", attachments: [{ filename: "a.jxbk", content: Buffer.from("x") }] });
    expect(log.mock.calls[1]?.[0]).toContain("Reply-To: jane@example.com");
    expect(log.mock.calls[1]?.[0]).toContain("Attachments: a.jxbk");
    expect(resendSend).not.toHaveBeenCalled();
  });
});

describe("with RESEND_API_KEY", () => {
  it("sends through Resend from MAIL_FROM", async () => {
    resendSend.mockResolvedValue({ data: { id: "1" }, error: null });
    const mailer = createMailer({ apiKey: "re_test", from: "Site <hello@example.com>" });
    expect(mailer.delivers).toBe(true);
    await mailer.send({ ...email, replyTo: "jane@example.com" });
    expect(resendSend).toHaveBeenCalledWith(
      expect.objectContaining({ from: "Site <hello@example.com>", ...email, replyTo: "jane@example.com" }),
    );
  });

  it("fails when Resend refuses the email", async () => {
    resendSend.mockResolvedValue({ data: null, error: { message: "domain not verified" } });
    const mailer = createMailer({ apiKey: "re_test", from: "Site <hello@example.com>" });
    await expect(mailer.send(email)).rejects.toThrow("Resend refused the email: domain not verified");
  });
});

describe("escapeHtml", () => {
  it("neutralises what a visitor typed", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;");
  });
});
