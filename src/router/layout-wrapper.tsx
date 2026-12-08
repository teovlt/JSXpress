import { Outlet } from "react-router";
import { Footer } from "@/components/customs/footer";
import { Navbar } from "@/components/customs/navbar";

interface LayoutWrapperProps {
  withLayout?: boolean;
}

export const LayoutWrapper = ({ withLayout = true }: LayoutWrapperProps) => {
  return (
    <>
      {withLayout && <Navbar />}
      <main className="flex-1">
        <Outlet />
      </main>
      {withLayout && <Footer />}
    </>
  );
};
