import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { MenuProvider } from "../hooks/useMenu";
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
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100000] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-white focus:text-brand-700 focus:shadow-lg"
      >
        Pular para o conteúdo
      </a>
      <AppSidebar />
      <Backdrop />
      <div
        className={`flex-1 min-w-0 transition-all duration-300 ease-in-out  ${
          isExpanded || isHovered ? "xl:ml-[270px]" : "xl:ml-[64px]"
        } ${isMobileOpen ? "ml-0" : ""}`}
      >
        <AppHeader />
        <main id="conteudo" tabIndex={-1} className="p-4 pb-20 mx-auto max-w-(--breakpoint-2xl) md:p-6 md:pb-24 focus:outline-none">
          <Suspense fallback={<CarregandoPagina />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <SidebarProvider>
      <MenuProvider>
        <LayoutContent />
      </MenuProvider>
    </SidebarProvider>
  );
};

export default AppLayout;
