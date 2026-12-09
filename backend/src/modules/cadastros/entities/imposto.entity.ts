import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('impostos')
export class ImpostoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigo: string | null;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ name: 'plano_contas', type: 'varchar', length: 300, nullable: true })
  planoContas: string | null;

  @Column({ type: 'numeric', precision: 15, scale: 2, nullable: true })
  valor: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  moeda: string | null;

  @Column({ name: 'codigo_contabil', type: 'varchar', length: 100, nullable: true })
  codigoContabil: string | null;

  @Column({ name: 'historico_padrao', type: 'varchar', length: 300, nullable: true })
  historicoPadrao: string | null;

  // Legacy
  @Column({ type: 'varchar', length: 20, nullable: true })
  sigla: string | null;

  @Column({ name: 'conta_financeira', type: 'varchar', length: 200, nullable: true })
  contaFinanceira: string | null;

  @Column({ name: 'conta_contabil', type: 'varchar', length: 200, nullable: true })
  contaContabil: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
