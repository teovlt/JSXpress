import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { failed, ok, sessionAs } from "@/test/auth-client";
import { renderPage } from "@/test/render";
import { toast } from "@/test/sonner";
import { AdminUsers } from ".";

vi.mock("@/lib/auth-client", () => import("@/test/auth-client"));
vi.mock("sonner", () => import("@/test/sonner"));

const admin = vi.mocked(authClient.admin);

const account = (id: string, role: string, name = id) => ({
  id,
  name,
  email: `${id}@example.com`,
  role,
  createdAt: "2026-01-15T00:00:00Z",
});

const listOf = (...users: ReturnType<typeof account>[]) => admin.listUsers.mockResolvedValue(ok({ users }) as never);

const renderAs = (role: "admin" | "dev") => renderPage(<AdminUsers />, { path: "/admin", context: sessionAs(role) });

/** The list item of an account, found by its email. */
const row = async (id: string) => (await screen.findByText(new RegExp(`${id}@example.com`))).closest("li") as HTMLElement;

describe("Accounts page", () => {
  it("lists every account with its role, and marks your own", async () => {
    listOf(account("me", "dev", "Me"), account("client", "admin", "Client"), account("old", "user", "Old"));
    renderAs("dev");
    expect(within(await row("me")).getByText("(vous)")).toBeInTheDocument();
    expect(within(await row("me")).queryByRole("button", { name: "Supprimer" })).toBeNull();
    expect(within(await row("client")).getByText(/Administrateur · client@example.com/)).toBeInTheDocument();
    expect(within(await row("old")).getByText(/^user ·/)).toBeInTheDocument();
  });

  it("lets a client's admin remove admins, but not devs", async () => {
    listOf(account("me", "admin", "Me"), account("dev", "dev", "Dev"), account("other", "admin", "Other"));
    renderAs("admin");
    expect(within(await row("dev")).queryByRole("button", { name: "Supprimer" })).toBeNull();
    expect(within(await row("other")).getByRole("button", { name: "Supprimer" })).toBeInTheDocument();
  });

  it("says when the accounts cannot be listed", async () => {
    admin.listUsers.mockResolvedValue(failed("UNKNOWN") as never);
    renderAs("dev");
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it("removes an account after confirmation, and reloads the list", async () => {
    listOf(account("me", "dev", "Me"), account("client", "admin", "Client"));
    admin.removeUser.mockResolvedValueOnce(failed("UNKNOWN") as never).mockResolvedValueOnce(ok() as never);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
    renderAs("dev");
    const user = userEvent.setup();
    const remove = within(await row("client")).getByRole("button", { name: "Supprimer" });

    await user.click(remove);
    expect(admin.removeUser).not.toHaveBeenCalled();
    await user.click(remove);
    expect(toast.error).toHaveBeenCalled();
    await user.click(remove);
    expect(admin.removeUser).toHaveBeenLastCalledWith({ userId: "client" });
    expect(toast.success).toHaveBeenCalledWith("Compte supprimé.");
    expect(admin.listUsers).toHaveBeenCalledTimes(2);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("client@example.com"));
  });

  const fillNewAccount = async (role?: "admin" | "dev") => {
    const user = userEvent.setup();
    const form = screen.getByRole("button", { name: "Créer le compte" }).closest("form") as HTMLElement;
    await user.type(within(form).getByLabelText("Nom"), "Client");
    await user.type(within(form).getByLabelText("Email"), "client@example.com");
    await user.type(within(form).getByLabelText("Mot de passe"), "a-long-enough-password");
    if (role) await user.selectOptions(within(form).getByLabelText("Rôle"), role);
    await user.click(within(form).getByRole("button", { name: "Créer le compte" }));
    return form;
  };

  it("lets a dev create a dev", async () => {
    listOf();
    admin.createUser.mockResolvedValue(ok() as never);
    renderAs("dev");
    const form = await fillNewAccount("dev");
    expect(admin.createUser).toHaveBeenCalledWith({
      name: "Client",
      email: "client@example.com",
      password: "a-long-enough-password",
      role: "dev",
    });
    expect(toast.success).toHaveBeenCalledWith("Compte créé.");
    expect(within(form).getByLabelText("Nom")).toHaveValue("");
  });

  it("only lets a client's admin create admins", async () => {
    listOf();
    admin.createUser.mockResolvedValue(failed("USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") as never);
    renderAs("admin");
    expect(screen.queryByLabelText("Rôle")).toBeNull();
    await fillNewAccount();
    expect(admin.createUser).toHaveBeenCalledWith(expect.objectContaining({ role: "admin" }));
    expect(toast.error).toHaveBeenCalledWith("Un compte existe déjà avec cet email.");
  });

  it("changes your own password", async () => {
    listOf();
    vi.mocked(authClient.changePassword)
      .mockResolvedValueOnce(failed("INVALID_PASSWORD") as never)
      .mockResolvedValueOnce(ok() as never);
    renderAs("admin");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Mot de passe actuel"), "the-old-password");
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "a-brand-new-password");
    const submit = screen.getByRole("button", { name: "Changer le mot de passe" });
    await user.click(submit);
    expect(toast.error).toHaveBeenCalledWith("Mot de passe actuel incorrect.");
    await user.click(submit);
    expect(authClient.changePassword).toHaveBeenLastCalledWith({
      currentPassword: "the-old-password",
      newPassword: "a-brand-new-password",
      revokeOtherSessions: true,
    });
    expect(toast.success).toHaveBeenCalledWith("Mot de passe changé.");
  });
});
