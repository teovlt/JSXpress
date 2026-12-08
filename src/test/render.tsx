import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { createMemoryRouter, type InitialEntry, Outlet, RouterProvider } from "react-router";
import { ThemeProvider } from "@/providers/theme-provider";

interface RenderOptions {
  /** The route pattern of the page. */
  path?: string;
  /** Where the browser is: a URL, or a location with state. Defaults to `path`. */
  url?: InitialEntry;
  /** What the parent route hands down with <Outlet context> (the session, in the back office). */
  context?: unknown;
}

/** Renders a page as the app does (theme, router) at a given URL. Any other URL shows "other page". */
export const renderPage = (element: ReactElement, { path = "/", url = path, context }: RenderOptions = {}) => {
  const router = createMemoryRouter(
    [
      { element: <Outlet context={context} />, children: [{ path, element }] },
      { path: "*", element: <p>other page</p> },
    ],
    { initialEntries: [url] },
  );
  return { ...render(<RouterProvider router={router} />, { wrapper: ThemeProvider }), router };
};
