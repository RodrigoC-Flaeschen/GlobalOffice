import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_registros_cobranca')
export class RegistroCobrancaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'unidade_cobranca_id', type: 'int' })
  unidadeCobrancaId: number;

  @Column({ name: 'cobranca_id', type: 'int', nullable: true })
  cobrancaId: number | null;

  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  valor: number;

  @Column({ type: 'date' })
  vencimento: string;

  @Column({ type: 'varchar', length: 7, nullable: true })
  competencia: string | null;

  @Column({ type: 'varchar', length: 20, default: 'em dia' })
  status: string;

  @Column({ name: 'negociacao_id', type: 'int', nullable: true })
  negociacaoId: number | null;

  @Column({
    name: 'tipo_registro',
    type: 'varchar',
    length: 10,
    default: 'debito',
  })
  tipoRegistro: string;

  @Column({ name: 'numero_parcela', type: 'int', nullable: true })
  numeroParcela: number | null;

  @Column({ name: 'ultima_notificacao', type: 'date', nullable: true })
  ultimaNotificacao: string | null;

  @Column({ name: 'data_pagamento', type: 'date', nullable: true })
  dataPagamento: string | null;

  @Column({
    name: 'valor_pago',
    type: 'decimal',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  valorPago: number | null;

  @Column({
    name: 'forma_pagamento',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  formaPagamento: string | null;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
