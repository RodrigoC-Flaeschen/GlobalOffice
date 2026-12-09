/*
 * TarefasEntity — representa tarefas e demandas do escritório.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tarefas')
export class TarefasEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'data_solicitacao', type: 'date', nullable: true })
  dataSolicitacao: string | null;

  @Column({ type: 'date', nullable: true })
  prazo: string | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ name: 'numero_registro', type: 'varchar', length: 100, nullable: true })
  numeroRegistro: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  classificacao: string | null;

  @Column({ name: 'tipo_tarefa', type: 'varchar', length: 100, nullable: true })
  tipoTarefa: string | null;

  @Column({ name: 'objeto_demanda', type: 'varchar', length: 300, nullable: true })
  objetoDemanda: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ name: 'setor_responsavel', type: 'varchar', length: 100, nullable: true })
  setorResponsavel: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  gestor: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  materia: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  assunto: string | null;

  @Column({ type: 'varchar', length: 20, default: 'em-andamento' })
  situacao: string;

  @Column({ name: 'status_kanban', type: 'varchar', length: 20, default: 'novas' })
  statusKanban: string;

  @Column({ type: 'text', nullable: true })
  atividade: string | null;

  @Column({ name: 'prazo_desejavel', type: 'date', nullable: true })
  prazoDesejavel: string | null;

  @Column({ type: 'date', nullable: true })
  conclusao: string | null;

  @Column({ name: 'observacoes_conclusao', type: 'text', nullable: true })
  observacoesConclusao: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
