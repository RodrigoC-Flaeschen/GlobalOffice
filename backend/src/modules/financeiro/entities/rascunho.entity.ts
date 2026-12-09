/*
 * RascunhoEntity — rascunhos financeiros (pré-lançamentos) do tenant.
 * Tabela: fin_rascunhos
 * Suporta soft delete via deleted_at e isolamento multi-tenant via tenant_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_rascunhos')
export class RascunhoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'date' })
  data: string;

  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;

  @Column({ name: 'escritorio_id', type: 'int', nullable: true })
  escritorioId: number | null;

  @Column({ name: 'forma_pagamento_id', type: 'int', nullable: true })
  formaPagamentoId: number | null;

  @Column({ name: 'centro_custo_id', type: 'int', nullable: true })
  centroCustoId: number | null;

  @Column({ name: 'favorecido_id', type: 'int', nullable: true })
  favorecidoId: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  processo: string | null;

  @Column({ name: 'data_vencimento', type: 'date', nullable: true })
  dataVencimento: string | null;

  @Column({ name: 'data_fechamento', type: 'date', nullable: true })
  dataFechamento: string | null;

  @Column({ name: 'valor_total', type: 'decimal', precision: 15, scale: 2, default: 0 })
  valorTotal: number;

  @Column({ type: 'varchar', length: 20, default: 'aberto' })
  situacao: string;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
