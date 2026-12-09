import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('tarefas_ocorrencias')
export class TarefasOcorrenciasEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'tarefa_id', type: 'int' })
  tarefaId: number;

  @Column({ name: 'data_ocorrencia', type: 'date', nullable: true })
  dataOcorrencia: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ type: 'text', nullable: true })
  detalhamento: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
