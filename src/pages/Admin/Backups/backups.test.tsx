import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { json, mockApi } from "@/test/api";
import { renderPage } from "@/test/render";
import { toast } from "@/test/sonner";
import { AdminBackups } from ".";

vi.mock("sonner", () => import("@/test/sonner"));

const state = (overrides: object = {}) => ({ enabled: true, schedule: "0 3 * * *", emailsCopies: false, backups: [], ...overrides });

const file = (name: string, sizeBytes: number) => ({ name, sizeBytes, createdAt: "2026-12-08T03:00:00.000Z" });

describe("Backups page", () => {
  it("shows the schedule, the email copies and the files to download", async () => {
    mockApi({
      "GET /api/admin/backups": json(
        200,
        state({ emailsCopies: true, backups: [file("site-a.jxbk", 2048), file("site-b.jxbk", 3 * 1024 * 1024)] }),
      ),
    });
    renderPage(<AdminBackups />);
    expect(await screen.findByText("Sauvegarde automatique planifiée (0 3 * * *).")).toBeInTheDocument();
    expect(screen.getByText("Une copie de chaque sauvegarde est envoyée par email.")).toBeInTheDocument();
    expect(screen.getByText(/site-a.jxbk · 2 ko/)).toBeInTheDocument();
    expect(screen.getByText(/site-b.jxbk · 3 Mo/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Télécharger" })[0]).toHaveAttribute("href", "/api/admin/backups/site-a.jxbk");
  });

  it("says when backups only stay on the server, or only run by hand", async () => {
    mockApi({ "GET /api/admin/backups": json(200, state({ schedule: null })) });
    renderPage(<AdminBackups />);
    expect(await screen.findByText(/uniquement à la main/)).toBeInTheDocument();
    expect(screen.getByText(/restent sur le serveur/)).toBeInTheDocument();
    expect(screen.getByText("Aucune sauvegarde pour le moment.")).toBeInTheDocument();
  });

  it("says when backups are disabled, and offers no button", async () => {
    mockApi({ "GET /api/admin/backups": json(200, state({ enabled: false })) });
    renderPage(<AdminBackups />);
    expect(await screen.findByText(/BACKUP_ENCRYPTION_KEY n'est pas définie/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sauvegarder maintenant" })).toBeDisabled();
  });

  it("says when the page cannot be loaded", async () => {
    mockApi({ "GET /api/admin/backups": json(500) });
    renderPage(<AdminBackups />);
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Une erreur est survenue, réessayez."));
  });

  it("makes a backup now and shows it", async () => {
    let made = false;
    mockApi({
      "GET /api/admin/backups": () => json(200, state({ backups: made ? [file("site-new.jxbk", 1024)] : [] })),
      "POST /api/admin/backups": () => {
        made = true;
        return json(201, {});
      },
    });
    renderPage(<AdminBackups />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Sauvegarder maintenant" }));
    expect(await screen.findByText(/site-new.jxbk/)).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Sauvegarde terminée.");
  });

  it("explains a backup that could not be made", async () => {
    let answer = json(409);
    mockApi({ "GET /api/admin/backups": json(200, state()), "POST /api/admin/backups": () => answer });
    renderPage(<AdminBackups />);
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: "Sauvegarder maintenant" });
    await user.click(button);
    expect(toast.error).toHaveBeenLastCalledWith(expect.stringContaining("désactivées"));
    answer = json(500);
    await user.click(button);
    expect(toast.error).toHaveBeenLastCalledWith("La sauvegarde a échoué.");
  });
});
