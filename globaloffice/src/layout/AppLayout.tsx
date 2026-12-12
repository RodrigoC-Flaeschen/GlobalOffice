import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { Suspense } from "react";
import { Outlet } from "react-router";
import { CarregandoPagina } from "../components/common/CarregandoPagina";
import AppHeader from "./AppHeader";
import Backdrop from "./Backdrop";
import AppSidebar from "./AppSidebar";

const LayoutContent: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  return (
    <div className="min-h-screen xl:flex">
      <AppSidebar />
      <Backdrop />
      <div
        className={`flex-1 min-w-0 transition-all duration-300 ease-in-out  ${
          isExpanded || isHovered ? "xl:ml-[270px]" : "xl:ml-[64px]"
        } ${isMobileOpen ? "ml-0" : ""}`}
      >
        <AppHeader />
        <div className="p-4 pb-20 mx-auto max-w-(--breakpoint-2xl) md:p-6 md:pb-24">
          <Suspense fallback={<CarregandoPagina />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <SidebarProvider>
      <LayoutContent />
    </SidebarProvider>
  );
};

export default AppLayout;
