/*
 * AppSidebar for GlobalOffice
 * Dynamic sidebar driven by API menu response, with collapse/hover/mobile support
 * Supports flat children and sub-grouped children (subGroups)
 */

import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  LayoutGrid,
  Scale,
  DollarSign,
  Building2,
  Table2,
  MessageCircle,
  Brain,
  Settings,
  Users,
  ChevronDown,
  ChevronRight,
  LogOut,
  User2,
  Home,
} from "lucide-react";
import { useSidebar } from "../context/SidebarContext";
import { useMenu } from "../hooks/useMenu";
import { useAuth } from "../hooks/useAuth";
import { MenuSubItem, MenuSubGroup } from "../types/menu.types";

const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3000/api").replace(/\/api$/, "");

const ICON_MAP: Record<string, React.ReactNode> = {
  home: <Home size={20} />,
  grid: <LayoutGrid size={20} />,
  scale: <Scale size={20} />,
  "dollar-sign": <DollarSign size={20} />,
  "building-2": <Building2 size={20} />,
  table: <Table2 size={20} />,
  table2: <Table2 size={20} />,
  "message-circle": <MessageCircle size={20} />,
  brain: <Brain size={20} />,
  settings: <Settings size={20} />,
  users: <Users size={20} />,
};

const ChildLink: React.FC<{
  child: MenuSubItem;
  isActive: (path: string) => boolean;
  italic?: boolean;
}> = ({ child, isActive, italic = false }) => (
  <Link
    to={child.path}
    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition
      ${italic ? "italic" : ""}
      ${
        isActive(child.path)
          ? "bg-brand-600 text-white font-medium not-italic"
          : "text-gray-400 hover:bg-white/10 hover:text-white"
      }
    `}
  >
    {child.label}
  </Link>
);

const SubGroupSection: React.FC<{
  group: MenuSubGroup;
  isActive: (path: string) => boolean;
  isOpen: boolean;
  onToggle: () => void;
}> = ({ group, isActive, isOpen, onToggle }) => {
  const hasActive = group.children.some((c) => isActive(c.path));

  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-sm font-semibold transition
          ${hasActive ? "text-brand-300" : "text-gray-200 hover:text-white"}
          hover:bg-white/5
        `}
      >
        <span>{group.label}</span>
        {isOpen
          ? <ChevronDown size={14} className="flex-shrink-0 opacity-60" />
          : <ChevronRight size={14} className="flex-shrink-0 opacity-60" />
        }
      </button>

      {isOpen && (
        <div className="ml-3 border-l border-white/10 pl-2 pb-1 space-y-0.5 mt-0.5">
          {group.children.map((child) => (
            <ChildLink key={child.key} child={child} isActive={isActive} italic />
          ))}
        </div>
      )}
    </div>
  );
};

const AppSidebar: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen, setIsHovered, toggleMobileSidebar } =
    useSidebar();
  const { menu, isLoading } = useMenu();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const [openSubGroup, setOpenSubGroup] = useState<string | null>(null);
  const [menuInitialized, setMenuInitialized] = useState(false);

  // Abre automaticamente o módulo e subgrupo correspondente à URL atual ao carregar/atualizar a página
  useEffect(() => {
    if (!menu || menuInitialized) return;
    setMenuInitialized(true);
    const currentPath = location.pathname;
    const activeItem = menu.items.find((item) => {
      if (item.children) return item.children.some((c) => c.path === currentPath);
      if (item.subGroups) return item.subGroups.some((sg) => sg.children.some((c) => c.path === currentPath));
      return false;
    });
    if (activeItem) {
      setOpenItems({ [activeItem.key]: true });
      if (activeItem.subGroups) {
        const activeSg = activeItem.subGroups.find((sg) =>
          sg.children.some((c) => c.path === currentPath)
        );
        if (activeSg) setOpenSubGroup(activeSg.key);
      }
    }
  }, [menu, location.pathname, menuInitialized]);

  const isVisible = isExpanded || isHovered || isMobileOpen;

  const toggleItem = (key: string) => {
    setOpenItems((prev) => {
      const isOpen = prev[key];
      return isOpen ? {} : { [key]: true };
    });
    setOpenSubGroup(null);
  };

  const toggleSubGroup = (key: string) => {
    setOpenSubGroup((prev) => (prev === key ? null : key));
  };

  const isActive = (path?: string) =>
    path ? location.pathname === path : false;

  const isParentActive = (item: { children?: MenuSubItem[]; subGroups?: MenuSubGroup[] }) => {
    if (item.children) return item.children.some((c) => isActive(c.path));
    if (item.subGroups)
      return item.subGroups.some((sg) => sg.children.some((c) => isActive(c.path)));
    return false;
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <>
      {/* Overlay for mobile */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-fundo-menu xl:hidden"
          onClick={toggleMobileSidebar}
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-screen z-menu flex flex-col bg-menu transition-all duration-300
          ${isExpanded || isHovered ? "w-[270px]" : "w-[64px]"}
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full xl:translate-x-0"}
        `}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Logo */}
        {/* Mesma altura da barra superior (h-16), para as linhas se encontrarem */}
        <div className="flex items-center justify-center h-16 px-3 border-b border-white/10">
          <div className="flex items-center justify-center min-w-0">
            {/* Menu aberto: só a logo do Global Office. Menu recolhido: só o "Q". */}
            {isVisible ? (
              <img
                src="/images/logo-globaloffice-login.png"
                alt="Global Office"
                className="object-contain"
                style={{ height: 52, maxWidth: 220 }}
              />
            ) : (
              <img
                src="/images/logo-qualidata-q.png"
                alt="Qualidata"
                className="flex-shrink-0 object-contain"
                style={{ width: 36, height: 36 }}
              />
            )}
          </div>
        </div>

        {/* Menu */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-10 bg-white/10 rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : (
            menu?.items.map((item) => (
              <div key={item.key}>
                {item.children || item.subGroups ? (
                  <>
                    <button
                      onClick={() => toggleItem(item.key)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition
                        ${
                          isParentActive(item)
                            ? "bg-brand-600/20 text-brand-300"
                            : "text-gray-300 hover:bg-white/10 hover:text-white"
                        }
                      `}
                    >
                      <span className="flex-shrink-0">
                        {ICON_MAP[item.icon] || <LayoutGrid size={20} />}
                      </span>
                      {isVisible && (
                        <>
                          <span className="flex-1 text-left truncate">{item.label}</span>
                          {openItems[item.key] ? (
                            <ChevronDown size={16} className="flex-shrink-0" />
                          ) : (
                            <ChevronRight size={16} className="flex-shrink-0" />
                          )}
                        </>
                      )}
                    </button>

                    {isVisible && openItems[item.key] && (
                      <div className="ml-4 mt-1 border-l border-white/10 pl-3">
                        {item.entries ? (
                          /* Ordem exata: itens soltos intercalados com grupos */
                          <div className="space-y-0.5">
                            {item.entries.map((entry) =>
                              entry.type === "link" ? (
                                <ChildLink key={entry.key} child={entry} isActive={isActive} />
                              ) : (
                                <div key={entry.key} className="pt-0.5 first:pt-0">
                                  <SubGroupSection
                                    group={entry}
                                    isActive={isActive}
                                    isOpen={openSubGroup === entry.key}
                                    onToggle={() => toggleSubGroup(entry.key)}
                                  />
                                </div>
                              ),
                            )}
                          </div>
                        ) : (
                          <>
                            {/* Flat children */}
                            {item.children && (
                              <div className="space-y-0.5">
                                {item.children.map((child) => (
                                  <ChildLink key={child.key} child={child} isActive={isActive} />
                                ))}
                              </div>
                            )}

                            {/* Sub-grouped children */}
                            {item.subGroups && (
                              <div className="pt-1">
                                {item.subGroups.map((group) => (
                                  <SubGroupSection
                                    key={group.key}
                                    group={group}
                                    isActive={isActive}
                                    isOpen={openSubGroup === group.key}
                                    onToggle={() => toggleSubGroup(group.key)}
                                  />
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <a
                    href={item.path || "/"}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition
                      ${
                        isActive(item.path)
                          ? "bg-brand-600 text-white"
                          : "text-gray-300 hover:bg-white/10 hover:text-white"
                      }
                    `}
                  >
                    <span className="flex-shrink-0">
                      {ICON_MAP[item.icon] || <LayoutGrid size={20} />}
                    </span>
                    {isVisible && <span className="truncate">{item.label}</span>}
                  </a>
                )}
              </div>
            ))
          )}
        </nav>

        {/* User info at bottom */}
        <div className="border-t border-white/10 p-3">
          <div
            className={`flex items-center gap-3 px-2 py-2 ${
              isVisible ? "" : "justify-center"
            }`}
          >
            <div className="w-8 h-8 rounded-full flex-shrink-0 overflow-hidden bg-brand-600 flex items-center justify-center">
              {user?.photoUrl
                ? <img src={`${API_BASE}${user.photoUrl}`} alt={user.name} className="w-full h-full object-cover" />
                : <User2 size={16} className="text-white" />
              }
            </div>
            {isVisible && (
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{user?.name}</p>
                <p className="text-gray-400 text-xs truncate capitalize">
                  {user?.isMasterTenant ? 'Master' : user?.userType === 'gerente' ? 'Gerente' : 'Operador'}
                </p>
              </div>
            )}
            {isVisible && (
              <button
                onClick={handleLogout}
                className="text-gray-400 hover:text-white transition"
                title="Sair"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};

export default AppSidebar;
