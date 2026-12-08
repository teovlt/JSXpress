import { paths } from "@shared/routes";
import { createBrowserRouter } from "react-router";
import { Home } from "@/pages/Home";
import { NotFound } from "@/pages/NotFound";
import { LayoutWrapper } from "./layout-wrapper";

/**
 * The URLs live in shared/routes.ts, which the server also reads to answer unknown pages with a 404 status.
 * The back office is loaded only when someone opens it: visitors never download its code.
 */
export const router = createBrowserRouter([
  {
    element: <LayoutWrapper />,
    children: [
      { path: paths.home, element: <Home /> },
      { path: paths.contact, lazy: async () => ({ Component: (await import("@/pages/Contact")).Contact }) },
      { path: "*", element: <NotFound /> },
    ],
  },
  {
    path: paths.login,
    lazy: async () => ({ Component: (await import("@/pages/Login")).Login }),
  },
  {
    path: paths.admin,
    lazy: async () => ({ Component: (await import("@/pages/Admin/layout")).AdminLayout }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import("@/pages/Admin/Users")).AdminUsers }) },
      { path: paths.adminBackups, lazy: async () => ({ Component: (await import("@/pages/Admin/Backups")).AdminBackups }) },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
