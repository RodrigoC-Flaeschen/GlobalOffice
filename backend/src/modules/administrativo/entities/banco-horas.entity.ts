/*
 * BancoHorasEntity — representa lançamentos de banco de horas trabalhadas.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('banco_horas')
export class BancoHorasEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'date', nullable: true })
  data: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  processo: string | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  advogado: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  executor: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  area: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  tarefa: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  setor: string | null;

  @Column({ name: 'tipo_cobranca', type: 'varchar', length: 100, nullable: true })
  tipoCobranca: string | null;

  @Column({ name: 'tabela_honorarios', type: 'varchar', length: 200, nullable: true })
  tabelaHonorarios: string | null;

  @Column({ type: 'text', nullable: true })
  detalhamento: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  inicio: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fim: Date | null;

  @Column({ name: 'tempo_total', type: 'varchar', length: 20, nullable: true })
  tempoTotal: string | null;

  @Column({ type: 'boolean', default: true })
  cobrar: boolean;

  @Column({ name: 'valor_diferenciado', type: 'decimal', precision: 15, scale: 2, nullable: true, default: 0 })
  valorDiferenciado: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
