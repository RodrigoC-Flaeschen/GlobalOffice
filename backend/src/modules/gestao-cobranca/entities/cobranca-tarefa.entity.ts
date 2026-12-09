import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_cobranca_tarefas')
export class CobrancaTarefaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'cliente_id', type: 'int' })
  clienteId: number;

  @Column({ name: 'cobranca_id', type: 'int', nullable: true })
  cobrancaId: number | null;

  @Column({ length: 200 })
  titulo: string;

  @Column({ type: 'text', nullable: true })
  descricao: string | null;

  @Column({ type: 'date', nullable: true })
  prazo: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  tipo: string | null;

  @Column({ name: 'unidade_cobranca_id', type: 'int', nullable: true })
  unidadeCobrancaId: number | null;

  @Column({ type: 'varchar', length: 20, default: 'pendente' })
  status: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  solicitante: string | null;

  @Column({ name: 'data_conclusao', type: 'date', nullable: true })
  dataConclusao: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
