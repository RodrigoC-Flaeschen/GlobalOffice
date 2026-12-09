/*
 * FormaPagamentoEntity — cadastro de formas de pagamento.
 * Tabela: formas_pagamento
 */
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('formas_pagamento')
export class FormaPagamentoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 20, nullable: true, default: 'avista' })
  opcao: string | null;

  @Column({ name: 'permite_desconto', type: 'boolean', default: false })
  permiteDesconto: boolean;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  abreviatura: string | null;

  @Column({ name: 'num_parcelas', type: 'int', nullable: true, default: 0 })
  numParcelas: number | null;

  @Column({ name: 'pagamento_todo_dia', type: 'int', nullable: true, default: 0 })
  pagamentoTodoDia: number | null;

  @Column({ name: 'intervalo_parcelas', type: 'int', nullable: true, default: 0 })
  intervaloParcelas: number | null;

  @Column({ name: 'prazo_primeira_parcela', type: 'int', nullable: true, default: 0 })
  prazoPrimeiraParcela: number | null;

  @Column({ name: 'modelo_boleto', type: 'varchar', length: 200, nullable: true })
  modeloBoleto: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
