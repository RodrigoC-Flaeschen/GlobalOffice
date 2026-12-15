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
  /** Nome do cliente (escritório) do usuário, mostrado no topo da tela. */
  clienteNome?: string | null;
  isController: boolean;
  editarAtendimentoFinanceiro: boolean;
  editarAtendimento: boolean;
  modules: string[];
  photoUrl?: string | null;
  horarioAcesso?: HorarioAcesso | null;
  atalhos?: string[] | null;
  /** Precisa trocar a senha antes de usar o sistema (primeiro acesso). */
  trocarSenha?: boolean;
}

/** O token de renovação vem num cookie protegido, não no corpo. */
export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface Requires2FAResponse {
  requires2FA: true;
  twoFAToken: string;
}
