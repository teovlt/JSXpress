import { createBrowserRouter } from "react-router";
import { Home } from "@/pages/Home";
import { LayoutWrapper } from "./layout-wrapper";

export const router = createBrowserRouter([
  {
    element: <LayoutWrapper />,
    children: [{ path: "/", element: <Home /> }],
  },
]);
