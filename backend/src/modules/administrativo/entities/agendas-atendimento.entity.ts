/*
 * AgendasAtendimentoEntity — representa registros de agenda de atendimento.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('agendas_atendimento')
export class AgendasAtendimentoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'date', nullable: true })
  data: string | null;

  @Column({ name: 'hora_inicio', type: 'time', nullable: true })
  horaInicio: string | null;

  @Column({ name: 'hora_fim', type: 'time', nullable: true })
  horaFim: string | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ name: 'tipo_atendimento', type: 'varchar', length: 100, nullable: true })
  tipoAtendimento: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  assunto: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ type: 'text', nullable: true })
  detalhamento: string | null;

  @Column({ type: 'boolean', default: false })
  confirmado: boolean;

  @Column({ name: 'confirmado_em', type: 'timestamptz', nullable: true })
  confirmadoEm: Date | null;

  @Column({ name: 'confirmado_por', type: 'varchar', length: 200, nullable: true })
  confirmadoPor: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  opcao: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  escritorio: string | null;

  @Column({ type: 'boolean', default: false })
  notificacao: boolean;

  @Column({ type: 'int', nullable: true })
  antecedencia: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
