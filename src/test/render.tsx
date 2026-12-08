import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ThemeProvider } from "@/providers/theme-provider";

/** Renders a page as the app does (theme, router) at a given URL. */
export const renderPage = (element: ReactElement, options: { path?: string; url?: string } = {}) => {
  const path = options.path ?? "/";
  const url = options.url ?? path;
  const router = createMemoryRouter(
    [
      { path, element },
      { path: "*", element: <p>other page</p> },
    ],
    { initialEntries: [url] },
  );
  return { ...render(<RouterProvider router={router} />, { wrapper: ThemeProvider }), router };
};
