/*
 * useMenu hook — fetches the dynamic sidebar menu from the API
 * Only fetches when the user is authenticated
 */

import { useState, useEffect } from "react";
import { menuService } from "../services/menu.service";
import { MenuResponse } from "../types/menu.types";
import { useAuth } from "./useAuth";

export function useMenu() {
  const { isAuthenticated } = useAuth();
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setMenu(null);
      return;
    }
    setIsLoading(true);
    menuService
      .getMenu()
      .then(setMenu)
      .catch(() => setMenu(null))
      .finally(() => setIsLoading(false));
  }, [isAuthenticated]);

  return { menu, isLoading };
}
