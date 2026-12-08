import { isDev } from "@shared/roles";
import { Outlet, useOutletContext } from "react-router";
import type { Session } from "@/lib/auth-client";
import { NotFound } from "@/pages/NotFound";

/** Wraps the back-office pages only a dev may open (legal information, backups): others get "page not found". */
export const DevOnly = () => {
  const session = useOutletContext<Session>();
  return isDev(session.user.role) ? <Outlet context={session} /> : <NotFound />;
};
