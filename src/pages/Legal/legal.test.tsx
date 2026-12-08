import { emptyLegalInfo } from "@shared/legal";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { json, mockApi } from "@/test/api";
import { renderPage } from "@/test/render";
import { LegalNotice } from "./notice";
import { Privacy } from "./privacy";
import { useLegalInfo } from "./use-legal-info";

const filled = {
  ...emptyLegalInfo(),
  publisherName: "Gîte du Manoir SARL",
  publisherEmail: "contact@gite.example",
  hostName: "OVH SAS",
};

describe("Legal notice", () => {
  it("shows the details entered in the back office, and what is still missing", async () => {
    mockApi({ "GET /api/legal": json(200, filled) });
    renderPage(<LegalNotice />, { path: "/mentions-legales" });
    expect(await screen.findByText("Gîte du Manoir SARL")).toBeInTheDocument();
    expect(screen.getByText("OVH SAS")).toBeInTheDocument();
    expect(screen.getAllByText("à compléter").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "politique de confidentialité" })).toHaveAttribute("href", "/confidentialite");
    expect(screen.getByRole("link", { name: "teovillet.fr" })).toHaveAttribute("href", "https://teovillet.fr");
    expect(document.title).toBe("Mentions légales · JSXpress");
  });

  it("says when the details cannot be loaded", async () => {
    mockApi({ "GET /api/legal": json(500) });
    renderPage(<LegalNotice />, { path: "/mentions-legales" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger");
  });
});

describe("Privacy policy", () => {
  it("names the data controller, the host and the CNIL", async () => {
    mockApi({ "GET /api/legal": json(200, filled) });
    renderPage(<Privacy />, { path: "/confidentialite" });
    expect(await screen.findByText(/hébergé par OVH SAS/)).toBeInTheDocument();
    expect(screen.getByText(/traitées par Gîte du Manoir SARL/)).toHaveTextContent("(contact@gite.example)");
    expect(screen.getByText(/en écrivant à contact@gite.example/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CNIL" })).toHaveAttribute("href", "https://www.cnil.fr/fr/plaintes");
  });

  it("shows a missing host", async () => {
    mockApi({ "GET /api/legal": json(200, emptyLegalInfo()) });
    renderPage(<Privacy />, { path: "/confidentialite" });
    expect(await screen.findByText(/hébergé par à compléter/)).toBeInTheDocument();
  });
});

const Probe = () => {
  const info = useLegalInfo();
  return <p>{info === undefined ? "loading" : info === null ? "failed" : info.publisherName}</p>;
};

describe("useLegalInfo", () => {
  it("ignores an answer that arrives after the page was left", async () => {
    let answer: (response: Response) => void = () => {};
    vi.spyOn(globalThis, "fetch").mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { unmount } = renderPage(<Probe />);
    unmount();
    const error = vi.spyOn(console, "error");
    answer(json(200, filled));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(error).not.toHaveBeenCalled();
  });

  it("ignores a failure that arrives after the page was left", async () => {
    let fail: (error: Error) => void = () => {};
    vi.spyOn(globalThis, "fetch").mockReturnValue(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    const { unmount } = renderPage(<Probe />);
    unmount();
    const error = vi.spyOn(console, "error");
    fail(new Error("offline"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(error).not.toHaveBeenCalled();
  });
});
