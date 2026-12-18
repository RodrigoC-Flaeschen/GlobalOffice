/*
 * AppHeader for GlobalOffice
 * Botão do menu, busca rápida (telas e clientes), cliente ativo, tema e usuário logado
 */

import { useNavigate } from "react-router";
import { useSidebar } from "../context/SidebarContext";
import { ThemeToggleButton } from "../components/common/ThemeToggleButton";
import { useAuth } from "../hooks/useAuth";
import { User2, LogOut, Building2 } from "lucide-react";
import BuscaRapida from "./BuscaRapida";
import RegistrarPonto from "./RegistrarPonto";
import Sininho from "./Sininho";
import GlobalChat from "./GlobalChat";
import AjudaOnline from "./AjudaOnline";
import Novidades from "./Novidades";

const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3000/api").replace(/\/api$/, "");

const AppHeader: React.FC = () => {
  const { isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleToggle = () => {
    if (window.innerWidth >= 1280) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 flex w-full h-16 bg-white border-b border-gray-200 z-topo dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between grow h-full px-4 xl:px-6">
        {/* Hamburger */}
        <button
          className={`flex items-center justify-center w-10 h-10 text-gray-500 border border-gray-200 rounded-lg dark:border-gray-800 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition ${
            isMobileOpen ? "bg-gray-100 dark:bg-white/[0.03]" : ""
          }`}
          onClick={handleToggle}
          aria-label={isMobileOpen ? "Fechar menu" : "Abrir ou recolher o menu"}
        >
          {isMobileOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M6.21967 7.28131C5.92678 6.98841 5.92678 6.51354 6.21967 6.22065C6.51256 5.92775 6.98744 5.92775 7.28033 6.22065L11.999 10.9393L16.7176 6.22078C17.0105 5.92789 17.4854 5.92788 17.7782 6.22078C18.0711 6.51367 18.0711 6.98855 17.7782 7.28144L13.0597 12L17.7782 16.7186C18.0711 17.0115 18.0711 17.4863 17.7782 17.7792C17.4854 18.0721 17.0105 18.0721 16.7176 17.7792L11.999 13.0607L7.28033 17.7794C6.98744 18.0722 6.51256 18.0722 6.21967 17.7794C5.92678 17.4865 5.92678 17.0116 6.21967 16.7187L10.9384 12L6.21967 7.28131Z"
                fill="currentColor"
              />
            </svg>
          ) : (
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M0.583252 1C0.583252 0.585788 0.919038 0.25 1.33325 0.25H14.6666C15.0808 0.25 15.4166 0.585786 15.4166 1C15.4166 1.41421 15.0808 1.75 14.6666 1.75L1.33325 1.75C0.919038 1.75 0.583252 1.41422 0.583252 1ZM0.583252 11C0.583252 10.5858 0.919038 10.25 1.33325 10.25L14.6666 10.25C15.0808 10.25 15.4166 10.5858 15.4166 11C15.4166 11.4142 15.0808 11.75 14.6666 11.75L1.33325 11.75C0.919038 11.75 0.583252 11.4142 0.583252 11ZM1.33325 5.25C0.919038 5.25 0.583252 5.58579 0.583252 6C0.583252 6.41421 0.919038 6.75 1.33325 6.75L7.99992 6.75C8.41413 6.75 8.74992 6.41421 8.74992 6C8.74992 5.58579 8.41413 5.25 7.99992 5.25L1.33325 5.25Z"
                fill="currentColor"
              />
            </svg>
          )}
        </button>

        {/* Busca rápida */}
        <div className="flex-1 flex justify-center px-3 md:px-6 min-w-0">
          <BuscaRapida />
        </div>

        {/* Cliente ativo, tema e usuário */}
        <div className="flex items-center gap-3">
          {user?.clienteNome && (
            <div
              className="hidden lg:flex items-center gap-2 max-w-[260px] px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
              title={`Cliente: ${user.clienteNome}`}
            >
              <Building2 size={15} className="text-brand-600 dark:text-brand-300 flex-shrink-0" aria-hidden="true" />
              <span className="sr-only">Cliente:</span>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-200 truncate">{user.clienteNome}</span>
            </div>
          )}
          <RegistrarPonto />
          <AjudaOnline />
          <Novidades />
          <GlobalChat />
          <Sininho />
          <ThemeToggleButton />

          {user && (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-medium text-gray-800 dark:text-white leading-none">
                  {user.name}
                </span>
                <span className="text-xs text-gray-400 capitalize mt-0.5">
                  {user.isMasterTenant ? 'Master' : user.userType === 'gerente' ? 'Gerente' : 'Operador'}
                </span>
              </div>
              <div className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center bg-brand-600 flex-shrink-0">
                {user.photoUrl ? (
                  <img src={`${API_BASE}${user.photoUrl}`} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <User2 size={16} className="text-white" />
                )}
              </div>
              <button
                onClick={handleLogout}
                title="Sair"
                aria-label="Sair do sistema"
                className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
