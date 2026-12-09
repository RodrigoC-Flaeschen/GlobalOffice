/*
 * AtendimentosEntity — representa registros de atendimentos a clientes.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('atendimentos')
export class AtendimentosEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'pessoa_id', type: 'integer', nullable: true })
  pessoaId: number | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ type: 'date', nullable: true })
  data: string | null;

  @Column({ type: 'time', nullable: true })
  hora: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ name: 'tipo_atendimento', type: 'varchar', length: 100, nullable: true })
  tipoAtendimento: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  assunto: string | null;

  @Column({ type: 'text', nullable: true })
  detalhamento: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  opcao: string | null;

  @Column({ type: 'varchar', length: 50, default: 'geral' })
  modulo: string;

  @Column({ type: 'boolean', default: false })
  confirmado: boolean;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
