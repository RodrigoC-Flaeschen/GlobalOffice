/*
 * User and profile types for GlobalOffice
 * Defines system user, profile, and permission structures
 */

export interface UserProfile {
  id: number;
  nome: string;
  descricao?: string;
  tenantId?: string;
}

export interface Permission {
  moduleCode: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface HorarioIntervalo {
  inicio: string;
  fim: string;
}

export interface HorarioAcesso {
  diasSemana: number[];
  intervalos: HorarioIntervalo[];
}

export interface SystemUser {
  id: string;
  chave?: number;
  nome: string;
  login: string;
  email?: string;
  cpf?: string;
  tipo: 'gerente' | 'operador';
  perfilId?: number;
  isController: boolean;
  isActive: boolean;
  dataExpiracao?: string;
  tenantId?: string;
  createdAt: string;
  gender?: 'M' | 'F';
  photoUrl?: string;
  celular?: string;
  corDestaque?: string;
  lotacao?: string;
  gradeHorario?: string;
  limitarGrupo?: string;
  empresa?: string;
  escritorio?: string;
  sindicato?: string;
  sessaoMin?: number;
  acessoTarefas?: string;
  editarAtendimento?: boolean;
  editarAtendimentoFinanceiro?: boolean;
  pessoaId?: number;
  pessoaNome?: string;
  horarioAcesso?: HorarioAcesso;
  /** Formato antigo: lista de módulos; formato atual: módulo + função. */
  modulosAcesso?: string[] | { modulo: string; funcao: string }[] | null;
  googleCalendarId?: string | null;
  atalhos?: string[] | null;
}

export interface CreateUserDto {
  nome: string;
  login: string;
  email?: string;
  cpf?: string;
  senha: string;
  tipo?: 'gerente' | 'operador';
  perfilId?: number;
  isController?: boolean;
  isActive?: boolean;
  dataExpiracao?: string;
  gender?: 'M' | 'F';
  photoUrl?: string;
  celular?: string;
  corDestaque?: string;
  lotacao?: string;
  gradeHorario?: string;
  limitarGrupo?: string;
  empresa?: string;
  escritorio?: string;
  sindicato?: string;
  sessaoMin?: number;
  acessoTarefas?: string;
  editarAtendimento?: boolean;
  pessoaId?: number;
  horarioAcesso?: HorarioAcesso;
}

export interface UpdateUserDto {
  nome?: string;
  email?: string;
  cpf?: string;
  tipo?: 'gerente' | 'operador';
  perfilId?: number;
  isController?: boolean;
  isActive?: boolean;
  dataExpiracao?: string;
  gender?: 'M' | 'F';
  photoUrl?: string;
  celular?: string;
  corDestaque?: string;
  lotacao?: string;
  gradeHorario?: string;
  limitarGrupo?: string;
  empresa?: string;
  escritorio?: string;
  sindicato?: string;
  sessaoMin?: number;
  acessoTarefas?: string;
  editarAtendimento?: boolean;
  pessoaId?: number;
  horarioAcesso?: HorarioAcesso;
}
