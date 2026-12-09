import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_cobrancas')
export class CobrancaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'cliente_id', type: 'int' })
  clienteId: number;

  @Column({ name: 'unidade_cobranca_id', type: 'int' })
  unidadeCobrancaId: number;

  @Column({ name: 'data_abertura', type: 'date' })
  dataAbertura: string;

  @Column({ type: 'varchar', length: 20, default: 'sem_acordo' })
  negociacao: string | null;

  @Column({ type: 'varchar', length: 20, default: 'aberta' })
  situacao: string;

  @Column({ name: 'tipo_cobranca', type: 'varchar', length: 20, nullable: true })
  tipoCobranca: string | null;

  @Column({ name: 'numero_processo', type: 'varchar', length: 50, nullable: true })
  numeroProcesso: string | null;

  @Column({ name: 'ultimo_contato', type: 'date', nullable: true })
  ultimoContato: string | null;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @Column({ name: 'objeto_cobranca', type: 'text', nullable: true })
  objetoCobranca: string | null;

  @Column({ name: 'percentual_honorarios', type: 'decimal', precision: 5, scale: 2, default: 10 })
  percentualHonorarios: number;

  @Column({ name: 'percentual_multa', type: 'decimal', precision: 5, scale: 2, default: 2 })
  percentualMulta: number;

  @Column({ name: 'percentual_juros', type: 'decimal', precision: 5, scale: 2, default: 1 })
  percentualJuros: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  acrescimos: number;

  @Column({ name: 'data_lancamento', type: 'date', nullable: true })
  dataLancamento: string | null;

  @Column({ name: 'valor_total_parcelamento', type: 'decimal', precision: 15, scale: 2, nullable: true })
  valorTotalParcelamento: number | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
