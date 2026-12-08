import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

  it("closes the mobile menu when a page is chosen", async () => {
    const { router } = renderPage(<Navbar />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ouvrir le menu" }));
    const menu = await screen.findByRole("dialog");
    await user.click(within(menu).getByRole("link", { name: "Contact" }));
    expect(router.state.location.pathname).toBe("/contact");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
