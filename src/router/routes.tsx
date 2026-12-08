import { paths } from "@shared/routes";
import type { RouteObject } from "react-router";
import { Home } from "@/pages/Home";
import { NotFound } from "@/pages/NotFound";
import { LayoutWrapper } from "./layout-wrapper";

/**
 * The URLs live in shared/routes.ts, which the server also reads to answer unknown pages with a 404 status and to
 * build /sitemap.xml. Every page but the home page is loaded when someone opens it: visitors never download the
 * back office's code.
 */
export const routes: RouteObject[] = [
  {
    element: <LayoutWrapper />,
    children: [
      { path: paths.home, element: <Home /> },
      { path: paths.contact, lazy: async () => ({ Component: (await import("@/pages/Contact")).Contact }) },
      { path: paths.legalNotice, lazy: async () => ({ Component: (await import("@/pages/Legal/notice")).LegalNotice }) },
      { path: paths.privacy, lazy: async () => ({ Component: (await import("@/pages/Legal/privacy")).Privacy }) },
      { path: "*", element: <NotFound /> },
    ],
  },
  { path: paths.login, lazy: async () => ({ Component: (await import("@/pages/Login")).Login }) },
  { path: paths.forgotPassword, lazy: async () => ({ Component: (await import("@/pages/ForgotPassword")).ForgotPassword }) },
  { path: paths.resetPassword, lazy: async () => ({ Component: (await import("@/pages/ResetPassword")).ResetPassword }) },
  {
    path: paths.admin,
    lazy: async () => ({ Component: (await import("@/pages/Admin/layout")).AdminLayout }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import("@/pages/Admin/Users")).AdminUsers }) },
      {
        // Technical pages: dev accounts only (shared/roles.ts); the API refuses the others too
        lazy: async () => ({ Component: (await import("@/pages/Admin/dev-only")).DevOnly }),
        children: [
          { path: paths.adminBackups, lazy: async () => ({ Component: (await import("@/pages/Admin/Backups")).AdminBackups }) },
          { path: paths.adminLegal, lazy: async () => ({ Component: (await import("@/pages/Admin/Legal")).AdminLegal }) },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
];
