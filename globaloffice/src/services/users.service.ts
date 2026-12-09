/*
 * Users and profiles service for GlobalOffice
 * Handles CRUD operations for system users and access profiles
 */

import { api } from "./api";
import { SystemUser, CreateUserDto, UpdateUserDto, UserProfile, Permission } from "../types/user.types";

export const usersService = {
  async list(page = 1, limit = 15) {
    const res = await api.get(`/v1/users?page=${page}&limit=${limit}`);
    // res.data = { success, data: { data: [...], pagination: {...} } }
    return res.data.data as { data: SystemUser[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
  },

  async create(dto: CreateUserDto) {
    const res = await api.post("/v1/users", dto);
    return res.data.data as SystemUser;
  },

  async update(id: string, dto: UpdateUserDto) {
    const res = await api.patch(`/v1/users/${id}`, dto);
    return res.data.data as SystemUser;
  },

  async remove(id: string) {
    await api.delete(`/v1/users/${id}`);
  },

  async uploadPhoto(id: string, file: File) {
    const formData = new FormData();
    formData.append('photo', file);
    const res = await api.patch(`/v1/users/${id}/photo`, formData, {
      transformRequest: [(data, headers) => {
        if (headers) delete (headers as any)['Content-Type'];
        return data;
      }],
    });
    return res.data.data as { photoUrl: string };
  },
};

export const profilesService = {
  async list() {
    const res = await api.get("/v1/profiles");
    return res.data.data as UserProfile[];
  },

  async getOne(id: number) {
    const res = await api.get(`/v1/profiles/${id}`);
    return res.data.data as UserProfile & { permissions: Permission[] };
  },

  async create(dto: { nome: string; descricao?: string }) {
    const res = await api.post("/v1/profiles", dto);
    return res.data.data as UserProfile;
  },

  async update(id: number, dto: { nome: string; descricao?: string }) {
    const res = await api.patch(`/v1/profiles/${id}`, dto);
    return res.data.data as UserProfile;
  },

  async remove(id: number) {
    await api.delete(`/v1/profiles/${id}`);
  },

  async updatePermissions(id: number, permissions: Permission[]) {
    const res = await api.put(`/v1/profiles/${id}/permissions`, { permissions });
    return res.data.data;
  },
};
