/*
 * Tenant entity — represents a client/escritório in the SaaS system.
 * Every tenant-scoped row in the database references one tenant (tenant_id NOT NULL).
 * The Qualidata itself is also a tenant (CNPJ master), so its own data is isolated too.
 */
import { Column, Entity, OneToMany } from 'typeorm';
import { SuperUuidWithSoftDeleteEntity } from 'src/database/entities/super-uuid-with-soft-delete.entity';
import { TenantModuleEntity } from 'src/modules/tenant-modules/entities/tenant-module.entity';

export enum TenantStatus {
  ATIVO = 'ativo',
  INATIVO = 'inativo',
  SUSPENSO = 'suspenso',
  TRIAL = 'trial',
}

@Entity('tenants')
export class TenantEntity extends SuperUuidWithSoftDeleteEntity {
  @Column({ name: 'chave', type: 'bigint', nullable: true, insert: false, update: false })
  chave: number;

  @Column({ length: 200 })
  nome: string;

  @Column({ length: 18, unique: true })
  cnpj: string;

  @Column({ type: 'enum', enum: TenantStatus, default: TenantStatus.ATIVO })
  status: TenantStatus;

  @Column({ name: 'plano', length: 80, nullable: true })
  plano: string;

  @Column({ name: 'max_usuarios', type: 'int', default: 10 })
  maxUsuarios: number;

  @Column({ name: 'trial_days', type: 'int', nullable: true })
  trialDays: number | null;

  @Column({ name: 'autenticacao_2fa', default: false })
  autenticacao2FA: boolean;

  /**
   * Pessoa (cadastro da Qualidata) que deu origem a este cliente, quando o cliente
   * foi provisionado pelo fluxo "Cadastro de Pessoas + Contrato". Null para clientes
   * criados pelo cadastro de tenants e para a própria Qualidata.
   */
  @Column({ name: 'pessoa_id', type: 'int', nullable: true, unique: true })
  pessoaId: number | null;

  @OneToMany(() => TenantModuleEntity, (m) => m.tenant, { eager: false })
  modules?: TenantModuleEntity[];
}
