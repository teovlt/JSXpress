import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { createFakeMailer } from "./helpers/fake-mailer.ts";

const message = { name: "Jane <b>Doe</b>", email: "jane@example.com", message: "Hello, I would like a quote for a website." };

const setup = (options: { to?: string } = { to: "owner@example.com" }) => {
  const { mailer, sent } = createFakeMailer();
  const app = createApp({ mailer, contact: { to: options.to, siteName: "Acme" } });
  return { app, sent };
};

describe("POST /api/contact", () => {
  it("emails the message to CONTACT_EMAIL, with replies going to the visitor", async () => {
    const { app, sent } = setup();
    const res = await request(app).post("/api/contact").send(message);
    expect(res.status).toBe(202);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe("owner@example.com");
    expect(sent[0]?.replyTo).toBe("jane@example.com");
    expect(sent[0]?.subject).toBe("[Acme] Message from Jane <b>Doe</b>");
    expect(sent[0]?.text).toContain(message.message);
  });

  it("escapes what the visitor typed in the HTML", async () => {
    const { app, sent } = setup();
    await request(app).post("/api/contact").send(message);
    expect(sent[0]?.html).toContain("Jane &lt;b&gt;Doe&lt;/b&gt;");
    expect(sent[0]?.html).not.toContain("<b>Doe</b>");
  });

  it("names the invalid fields", async () => {
    const { app, sent } = setup();
    const res = await request(app).post("/api/contact").send({ name: "", email: "not-an-email", message: "short" });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(["name", "email", "message"]);
    expect(sent).toHaveLength(0);
  });

  it("answers bots that fill the honeypot as if it worked, and sends nothing", async () => {
    const { app, sent } = setup();
    const res = await request(app)
      .post("/api/contact")
      .send({ ...message, website: "https://spam.example" });
    expect(res.status).toBe(202);
    expect(sent).toHaveLength(0);
  });

  it("limits each visitor to 5 messages an hour", async () => {
    const { app } = setup();
    for (let i = 0; i < 5; i++) expect((await request(app).post("/api/contact").send(message)).status).toBe(202);
    expect((await request(app).post("/api/contact").send(message)).status).toBe(429);
  });

  it("accepts the message without CONTACT_EMAIL, but sends nothing", async () => {
    const { app, sent } = setup({ to: undefined });
    expect((await request(app).post("/api/contact").send(message)).status).toBe(202);
    expect(sent).toHaveLength(0);
  });

  it("answers 500 when the email cannot be sent, so the visitor knows", async () => {
    const { mailer } = createFakeMailer({ fails: true });
    const app = createApp({ mailer, contact: { to: "owner@example.com", siteName: "Acme" } });
    const res = await request(app).post("/api/contact").send(message);
    expect(res.status).toBe(500);
  });
});
