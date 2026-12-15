/*
 * useMenu hook — menu dinâmico (módulos contratados + perfil) vindo da API.
 *
 * Dentro do layout do sistema o menu é buscado uma vez só (MenuProvider) e
 * compartilhado entre o menu lateral, a busca rápida do topo e as telas.
 * Fora do provider (raro), o hook busca o menu sozinho.
 */

import { createContext, createElement, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { menuService } from "../services/menu.service";
import { MenuResponse } from "../types/menu.types";
import { useAuth } from "./useAuth";

interface MenuState {
  menu: MenuResponse | null;
  isLoading: boolean;
}

const MenuContext = createContext<MenuState | null>(null);

function useBuscarMenu(ativo: boolean): MenuState {
  const { isAuthenticated } = useAuth();
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [isLoading, setIsLoading] = useState(ativo && isAuthenticated);

  useEffect(() => {
    if (!ativo) return;
    if (!isAuthenticated) {
      setMenu(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    menuService
      .getMenu()
      .then(setMenu)
      .catch(() => setMenu(null))
      .finally(() => setIsLoading(false));
  }, [ativo, isAuthenticated]);

  return { menu, isLoading };
}

/** Busca o menu uma vez e entrega para todo o layout. */
export function MenuProvider({ children }: { children: ReactNode }) {
  const estado = useBuscarMenu(true);
  return createElement(MenuContext.Provider, { value: estado }, children);
}

export function useMenu(): MenuState {
  const compartilhado = useContext(MenuContext);
  const proprio = useBuscarMenu(compartilhado === null);
  return compartilhado ?? proprio;
}
