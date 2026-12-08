import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderPage } from "@/test/render";
import { Contact } from ".";

const answer = (status: number, body: object = {}) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

const fillAndSend = async () => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nom"), "Jane");
  await user.type(screen.getByLabelText("Email"), "jane@example.com");
  await user.type(screen.getByLabelText("Message"), "Hello, I would like a quote.");
  await user.click(screen.getByRole("button", { name: "Envoyer" }));
};

describe("Contact page", () => {
  it("sends the form to /api/contact and thanks the visitor", async () => {
    const fetch = answer(202, { sent: true });
    renderPage(<Contact />);
    await fillAndSend();

    expect(await screen.findByRole("status")).toHaveTextContent("Merci");
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe("/api/contact");
    expect(JSON.parse(String(init?.body))).toMatchObject({ name: "Jane", email: "jane@example.com", website: "" });
  });

  it("marks the fields the server refused", async () => {
    answer(400, { error: "Invalid message", fields: ["message"] });
    renderPage(<Contact />);
    await fillAndSend();

    expect(await screen.findByRole("alert")).toHaveTextContent("Vérifiez les champs");
    expect(screen.getByLabelText("Message")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Nom")).toHaveAttribute("aria-invalid", "false");
  });

  it("says when the visitor sent too many messages", async () => {
    answer(429);
    renderPage(<Contact />);
    await fillAndSend();
    expect(await screen.findByRole("alert")).toHaveTextContent("dans une heure");
  });

  it("says when the server cannot be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
    renderPage(<Contact />);
    await fillAndSend();
    expect(await screen.findByRole("alert")).toHaveTextContent("n'a pas pu partir");
  });

  it("says when the server answers something unreadable", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("<html>", { status: 502, headers: { "Content-Type": "application/json" } }),
    );
    renderPage(<Contact />);
    await fillAndSend();
    expect(await screen.findByRole("alert")).toHaveTextContent("n'a pas pu partir");
  });

  it("links to the privacy policy and has its own title", () => {
    renderPage(<Contact />);
    expect(screen.getByRole("link", { name: "En savoir plus" })).toHaveAttribute("href", "/confidentialite");
    expect(document.title).toBe("Contact · JSXpress");
  });

  it("hides the honeypot from people and keyboards", () => {
    renderPage(<Contact />);
    const honeypot = document.querySelector<HTMLInputElement>('input[name="website"]');
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot?.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
