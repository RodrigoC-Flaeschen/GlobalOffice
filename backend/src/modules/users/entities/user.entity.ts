/*
 * User entity — represents a system user (master, admin, or operacional).
 * tenantId is always set: Qualidata (master) users belong to the Qualidata tenant.
 * login is used for authentication (unique per tenant).
 */
import { Column, Entity, Index, Generated } from 'typeorm';
import { SuperUuidWithSoftDeleteEntity } from 'src/database/entities/super-uuid-with-soft-delete.entity';

export enum UserType {
  GERENTE = 'gerente',
  OPERADOR = 'operador',
}

export enum UserGender {
  M = 'M',
  F = 'F',
}

export interface HorarioIntervalo {
  inicio: string;
  fim: string;
}

export interface HorarioAcesso {
  diasSemana: number[];
  intervalos: HorarioIntervalo[];
}

@Entity('users')
@Index(['tenantId', 'login'], { unique: true, where: '"deleted_at" IS NULL' })
export class UserEntity extends SuperUuidWithSoftDeleteEntity {
  @Column({ name: 'chave', type: 'bigint', nullable: true, insert: false, update: false })
  chave: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ length: 150 })
  nome: string;

  @Column({ length: 150 })
  login: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string;

  @Column({ type: 'varchar', length: 14, nullable: true })
  cpf: string;

  @Column({ name: 'senha_hash', length: 255, select: false })
  senhaHash: string;

  @Column({ type: 'enum', enum: UserType, default: UserType.OPERADOR })
  tipo: UserType;

  @Column({ name: 'perfil_id', type: 'int', nullable: true })
  perfilId: number | null;

  @Column({ name: 'is_controller', default: false })
  isController: boolean;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'data_expiracao', type: 'date', nullable: true })
  dataExpiracao: Date | null;

  @Column({ name: 'horario_acesso', type: 'jsonb', nullable: true })
  horarioAcesso: HorarioAcesso | null;

  @Column({ type: 'enum', enum: UserGender, nullable: true })
  gender: UserGender | null;

  @Column({ name: 'photo_url', type: 'varchar', length: 500, nullable: true })
  photoUrl: string | null;

  @Column({ name: 'pessoa_id', type: 'int', nullable: true })
  pessoaId: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  celular: string | null;

  @Column({ name: 'cor_destaque', type: 'varchar', length: 50, nullable: true })
  corDestaque: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  lotacao: string | null;

  @Column({ name: 'grade_horario', type: 'varchar', length: 255, nullable: true })
  gradeHorario: string | null;

  @Column({ name: 'limitar_grupo', type: 'varchar', length: 255, nullable: true })
  limitarGrupo: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  empresa: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  escritorio: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  sindicato: string | null;

  @Column({ name: 'sessao_min', type: 'int', nullable: true })
  sessaoMin: number | null;

  @Column({ name: 'acesso_tarefas', type: 'varchar', length: 100, nullable: true })
  acessoTarefas: string | null;

  @Column({ name: 'editar_atendimento', default: false })
  editarAtendimento: boolean;

  @Column({ name: 'editar_atendimento_financeiro', default: false })
  editarAtendimentoFinanceiro: boolean;

  @Column({ name: 'modulos_acesso', type: 'jsonb', nullable: true })
  modulosAcesso: string[] | null;

  @Column({ name: 'google_calendar_id', type: 'varchar', length: 255, nullable: true })
  googleCalendarId: string | null;

  @Column({ type: 'jsonb', nullable: true })
  atalhos: string[] | null;

  /** Precisa trocar a senha no próximo acesso (senha inicial ou redefinida pela gestão). */
  @Column({ name: 'trocar_senha', default: false })
  trocarSenha: boolean;

  perfil?: any;
}
