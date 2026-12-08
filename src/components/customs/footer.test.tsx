import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderPage } from "@/test/render";
import { Footer } from "./footer";

describe("Footer", () => {
  it("links to the legal pages", () => {
    renderPage(<Footer />);
    expect(screen.getByRole("link", { name: "Mentions légales" })).toHaveAttribute("href", "/mentions-legales");
    expect(screen.getByRole("link", { name: "Politique de confidentialité" })).toHaveAttribute("href", "/confidentialite");
  });

  it("credits the site's author", () => {
    renderPage(<Footer />);
    expect(screen.getByText(/Site réalisé par/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Téo Villet" })).toHaveAttribute("href", "https://teovillet.fr");
  });
});
