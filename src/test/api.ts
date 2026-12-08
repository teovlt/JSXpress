import { vi } from "vitest";

export const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * Answers fetch("/api…") by "METHOD /path", e.g. { "GET /api/legal": json(200, {…}) }. A function gets the request
 * body. Anything else fails the test.
 */
export const mockApi = (routes: Record<string, Response | ((body: unknown) => Response | Promise<Response>)>) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    const route = routes[key];
    if (!route) throw new Error(`Unexpected request: ${key}`);
    return typeof route === "function" ? route(init?.body ? JSON.parse(String(init.body)) : undefined) : route.clone();
  });
