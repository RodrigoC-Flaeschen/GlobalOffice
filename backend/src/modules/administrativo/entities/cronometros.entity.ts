/*
 * CronometrosEntity — representa cronômetros de tempo em tarefas.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('cronometros')
export class CronometrosEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'timestamptz', nullable: true })
  inicio: Date | null;

  @Column({ name: 'tempo_total', type: 'varchar', length: 20, nullable: true })
  tempoTotal: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  processo: string | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  tarefa: string | null;

  @Column({ type: 'varchar', length: 20, default: 'em-andamento' })
  status: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  area: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  setor: string | null;

  @Column({ name: 'tipo_cobranca', type: 'varchar', length: 100, nullable: true })
  tipoCobranca: string | null;

  @Column({ name: 'tabela_honorarios', type: 'varchar', length: 200, nullable: true })
  tabelaHonorarios: string | null;

  @Column({ name: 'valor_diferenciado', type: 'decimal', precision: 15, scale: 2, nullable: true, default: 0 })
  valorDiferenciado: number | null;

  @Column({ type: 'text', nullable: true })
  detalhamento: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
