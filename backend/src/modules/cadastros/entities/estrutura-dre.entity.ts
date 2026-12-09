import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('estrutura_dre')
export class EstruturaDreEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigo: string | null;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ name: 'conta_resultado', type: 'varchar', length: 300, nullable: true })
  contaResultado: string | null;

  @Column({ name: 'opcao_vinculacao', type: 'varchar', length: 50, nullable: true, default: 'Conta título' })
  opcaoVinculacao: string | null;

  @Column({ name: 'contas_referenciadas', type: 'jsonb', nullable: true, default: () => "'[]'" })
  contasReferenciadas: Array<{ id: number; indice: string | null; nome: string }> | null;

  @Column({ name: 'conta_resultado1', type: 'varchar', length: 300, nullable: true })
  contaResultado1: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true, default: '+' })
  operacao: string | null;

  @Column({ name: 'conta_resultado2', type: 'varchar', length: 300, nullable: true })
  contaResultado2: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
