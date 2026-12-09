/*
 * Tenant (client) types for GlobalOffice
 * Defines tenant/escritório structures used in admin-master pages
 */

export type TenantStatus = 'ativo' | 'inativo' | 'suspenso' | 'trial';

export interface Tenant {
  id: string;
  nome: string;
  cnpj: string;
  status: TenantStatus;
  plano?: string;
  maxUsuarios: number;
  trialDays?: number;
  createdAt: string;
  modules?: TenantModule[];
}

export interface TenantModule {
  id: number;
  tenantId: string;
  moduleCode: string;
  isActive: boolean;
  config?: { maxProcessos?: number };
}

export interface TenantModuleInput {
  code: string;
  maxProcessos?: number;
}

export interface CreateTenantDto {
  nome: string;
  cnpj: string;
  status?: TenantStatus;
  trialDays?: number;
  plano?: string;
  maxUsuarios?: number;
  modules?: TenantModuleInput[];
}
