/*
 * Authentication types for GlobalOffice
 * Defines user, token, and login response structures
 */

export interface HorarioIntervalo { inicio: string; fim: string; }
export interface HorarioAcesso { diasSemana: number[]; intervalos: HorarioIntervalo[]; }

export interface User {
  id: string;
  name: string;
  email?: string;
  userType: 'gerente' | 'operador';
  isMasterTenant?: boolean;
  tenantId: string | null;
  isController: boolean;
  editarAtendimentoFinanceiro: boolean;
  editarAtendimento: boolean;
  modules: string[];
  photoUrl?: string | null;
  horarioAcesso?: HorarioAcesso | null;
  atalhos?: string[] | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface Requires2FAResponse {
  requires2FA: true;
  twoFAToken: string;
}
