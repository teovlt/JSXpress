import { vi } from "vitest";

/** Stand-in for sonner: vi.mock("sonner", () => import("@/test/sonner")), then check toast.success / toast.error. */
export const toast = { success: vi.fn(), error: vi.fn() };
