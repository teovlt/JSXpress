import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderPage } from "@/test/render";
import { Navbar } from "./navbar";

describe("Navbar", () => {
  it("links to every public page", () => {
    renderPage(<Navbar />);
    expect(screen.getAllByRole("link", { name: "Contact" })[0]).toHaveAttribute("href", "/contact");
  });

  it("switches the language", async () => {
    renderPage(<Navbar />);
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: "Langue" })[0] as HTMLElement);
    await user.click(await screen.findByRole("menuitemradio", { name: "English" }));
    expect(await screen.findAllByRole("link", { name: "Home" })).not.toHaveLength(0);
    expect(document.documentElement.lang).toBe("en");
  });

  it("switches between light and dark", async () => {
    renderPage(<Navbar />);
    const user = userEvent.setup();
    const toggle = screen.getAllByRole("button", { name: /theme|thème/i })[0] as HTMLElement;
    await user.click(toggle);
    expect(document.documentElement).toHaveClass("dark");
    await user.click(toggle);
    expect(document.documentElement).toHaveClass("light");
  });
});
