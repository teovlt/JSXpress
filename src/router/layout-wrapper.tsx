import { Outlet } from "react-router";
import { Footer } from "@/components/customs/footer";
import { Navbar } from "@/components/customs/navbar";

/** The public pages' frame: navbar, page, footer. */
export const LayoutWrapper = () => (
  <>
    <Navbar />
    <main className="flex-1">
      <Outlet />
    </main>
    <Footer />
  </>
);
