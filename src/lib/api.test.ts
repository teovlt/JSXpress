import { describe, expect, it, vi } from "vitest";
import { json } from "@/test/api";
import { ApiError, api } from "./api";

describe("api", () => {
  it("GETs JSON from /api with the session cookie", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(200, { ok: true }));
    expect(await api("/legal")).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith("/api/legal", { method: "GET", credentials: "same-origin", headers: undefined, body: undefined });
  });

  it("sends a JSON body", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(201, {}));
    await api("/admin/backups", { method: "POST", body: { a: 1 } });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: "POST", headers: { "Content-Type": "application/json" }, body: '{"a":1}' });
  });

  it("returns an empty object for an answer that is not JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("done", { status: 200 }));
    expect(await api("/x")).toEqual({});
  });

  it("throws an ApiError with the server's message and body", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json(400, { error: "Invalid message", fields: ["email"] }));
    const error = await api("/contact").catch((caught) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, message: "Invalid message", body: { fields: ["email"] } });
  });

  it("names the status when the server gives no message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 502 }));
    await expect(api("/x")).rejects.toMatchObject({ status: 502, message: "Request failed (502)" });
  });

  it("uses status 0 when the server cannot be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
    await expect(api("/x")).rejects.toMatchObject({ status: 0 });
  });
});
