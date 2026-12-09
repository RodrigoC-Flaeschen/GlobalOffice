/*
 * Menu service for GlobalOffice
 * Fetches dynamic sidebar menu from the API based on user permissions
 */

import { api } from "./api";
import { MenuResponse } from "../types/menu.types";

export const menuService = {
  async getMenu(): Promise<MenuResponse> {
    const res = await api.get("/v1/me/menu");
    return res.data.data;
  },
};
