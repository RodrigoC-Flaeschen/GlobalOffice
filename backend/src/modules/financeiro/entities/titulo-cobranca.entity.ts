/*
 * TituloCobrancaEntity — títulos de cobrança (faturas) gerados a partir de contratos financeiros.
 * Tabela: fin_titulos_cobranca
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

@Entity('fin_titulos_cobranca')
export class TituloCobrancaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'contrato_id', type: 'int', nullable: true })
  contratoId: number | null;

  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;

  @Column({ name: 'escritorio_id', type: 'int', nullable: true })
  escritorioId: number | null;

  @Column({ name: 'tipo_cobranca_id', type: 'int', nullable: true })
  tipoCobrancaId: number | null;

  @Column({ name: 'serie_nfe_id', type: 'int', nullable: true })
  serieNfeId: number | null;

  @Column({ name: 'centro_custo_id', type: 'int', nullable: true })
  centroCustoId: number | null;

  @Column({ name: 'forma_pagamento_id', type: 'int', nullable: true })
  formaPagamentoId: number | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  numero: string | null;

  @Column({ type: 'date' })
  data: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  valor: number;

  @Column({ type: 'varchar', length: 20, default: 'aberto' })
  status: string;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
