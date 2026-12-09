/*
 * ReceitaParcelaEntity — parcelas de receitas financeiras.
 * Tabela: fin_receitas_parcelas
 * Relacionada à ReceitaEntity via receita_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_receitas_parcelas')
export class ReceitaParcelaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'receita_id', type: 'int' })
  receitaId: number;

  @Column({ name: 'numero_parcela', type: 'int', default: 1 })
  numeroParcela: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  valor: number;

  @Column({ type: 'date' })
  vencimento: string;

  @Column({ name: 'data_recebimento', type: 'date', nullable: true })
  dataRecebimento: string | null;

  @Column({ name: 'valor_recebido', type: 'decimal', precision: 15, scale: 2, nullable: true })
  valorRecebido: number | null;

  @Column({ name: 'conta_id', type: 'int', nullable: true })
  contaId: number | null;

  @Column({ name: 'forma_pagamento_id', type: 'int', nullable: true })
  formaPagamentoId: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  documento: string | null;

  @Column({ type: 'varchar', length: 20, default: 'aberto' })
  status: string;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
