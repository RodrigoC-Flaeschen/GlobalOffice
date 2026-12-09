/*
 * Tenants service for GlobalOffice
 * Handles CRUD operations for tenants (escritórios) and their modules
 */

import { api } from "./api";
import { Tenant, CreateTenantDto } from "../types/tenant.types";

export const tenantsService = {
  async list(page = 1, limit = 15) {
    const res = await api.get(`/v1/tenants?page=${page}&limit=${limit}`);
    // res.data = { success, data: { data: [...], pagination: {...} } }
    return res.data.data as { data: Tenant[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
  },

  async create(dto: CreateTenantDto) {
    const res = await api.post("/v1/tenants", dto);
    return res.data.data as Tenant;
  },

  async update(id: string, dto: Partial<CreateTenantDto>) {
    const res = await api.patch(`/v1/tenants/${id}`, dto);
    return res.data.data as Tenant;
  },

  async remove(id: string) {
    await api.delete(`/v1/tenants/${id}`);
  },

  async getModules(id: string) {
    const res = await api.get(`/v1/tenants/${id}/modules`);
    return res.data.data;
  },

  async updateModules(id: string, activeModules: string[]) {
    const res = await api.put(`/v1/tenants/${id}/modules`, { activeModules });
    return res.data.data;
  },
};
