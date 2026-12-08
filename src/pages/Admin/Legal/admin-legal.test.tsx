import { emptyLegalInfo } from "@shared/legal";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { json, mockApi } from "@/test/api";
import { renderPage } from "@/test/render";
import { toast } from "@/test/sonner";
import { AdminLegal } from ".";

vi.mock("sonner", () => import("@/test/sonner"));

describe("Legal information page", () => {
  it("fills in the form from what is saved, and saves the changes", async () => {
    let saved: unknown;
    mockApi({
      "GET /api/legal": json(200, { ...emptyLegalInfo(), publisherName: "Gîte du Manoir" }),
      "PUT /api/admin/legal": (body) => {
        saved = body;
        return json(200, body);
      },
    });
    renderPage(<AdminLegal />);
    expect(await screen.findByLabelText("Raison sociale ou nom")).toHaveValue("Gîte du Manoir");
    expect(screen.getByRole("link", { name: "Mentions légales" })).toHaveAttribute("href", "/mentions-legales");

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Hébergeur"), "OVH SAS");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(toast.success).toHaveBeenCalledWith("Informations enregistrées.");
    expect(saved).toMatchObject({ publisherName: "Gîte du Manoir", hostName: "OVH SAS", hostAddress: "" });
  });

  it("says when saving failed", async () => {
    mockApi({ "GET /api/legal": json(200, emptyLegalInfo()), "PUT /api/admin/legal": json(400) });
    renderPage(<AdminLegal />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Enregistrer" }));
    expect(toast.error).toHaveBeenCalledWith("L'enregistrement a échoué.");
  });

  it("says when the details cannot be loaded", async () => {
    mockApi({ "GET /api/legal": json(500) });
    renderPage(<AdminLegal />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger");
  });
});
