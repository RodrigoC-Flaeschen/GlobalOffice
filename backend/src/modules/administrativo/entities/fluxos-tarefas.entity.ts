/*
 * FluxosTarefasEntity — representa fluxos/modelos de tarefas reutilizáveis.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fluxos_tarefas')
export class FluxosTarefasEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  titulo: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  classificacao: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  materia: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  gestor: string | null;

  @Column({ name: 'tarefas_vinculadas', type: 'jsonb', nullable: true, default: [] })
  tarefasVinculadas: Record<string, unknown>[] | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
