/*
 * DespesaParcelaEntity — parcelas de despesas financeiras.
 * Tabela: fin_despesas_parcelas
 * Relacionada à DespesaEntity via despesa_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_despesas_parcelas')
export class DespesaParcelaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'despesa_id', type: 'int' })
  despesaId: number;

  @Column({ name: 'numero_parcela', type: 'int', default: 1 })
  numeroParcela: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  valor: number;

  @Column({ type: 'date' })
  vencimento: string;

  @Column({ name: 'data_pagamento', type: 'date', nullable: true })
  dataPagamento: string | null;

  @Column({ name: 'valor_pago', type: 'decimal', precision: 15, scale: 2, nullable: true })
  valorPago: number | null;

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
