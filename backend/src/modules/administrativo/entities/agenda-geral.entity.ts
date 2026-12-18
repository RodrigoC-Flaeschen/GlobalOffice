/*
 * AgendaGeralEntity — representa registros da agenda geral do escritório.
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('agenda_geral')
export class AgendaGeralEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'date', nullable: true })
  data: string | null;

  @Column({ name: 'hora_inicio', type: 'time', nullable: true })
  horaInicio: string | null;

  @Column({ name: 'hora_fim', type: 'time', nullable: true })
  horaFim: string | null;

  @Column({ name: 'data_fim', type: 'date', nullable: true })
  dataFim: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  compromisso: string | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ type: 'text', nullable: true })
  detalhamento: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  fonte: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  cor: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  local: string | null;

  /** Link da reunião virtual (ZOOM, Meet, Teams), sempre https. */
  @Column({
    name: 'link_reuniao',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  linkReuniao: string | null;

  @Column({ type: 'boolean', default: false })
  confirmado: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
