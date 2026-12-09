/*
 * ContaFinanceiraEntity — cadastro de contas financeiras (bancos, caixas).
 * Tabela: contas_financeiras
 */
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('contas_financeiras')
export class ContaFinanceiraEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  banco: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  agencia: string | null;

  @Column({ name: 'numero_conta', type: 'varchar', length: 50, nullable: true })
  numeroConta: string | null;

  @Column({ name: 'saldo_inicial', type: 'decimal', precision: 15, scale: 2, nullable: true, default: 0 })
  saldoInicial: number | null;

  @Column({ name: 'data_saldo_inicial', type: 'date', nullable: true })
  dataSaldoInicial: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  tipo: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true, default: 'Conta Título' })
  classificacao: string | null;

  @Column({ name: 'conta_mae_id', type: 'int', nullable: true })
  contaMaeId: number | null;

  @Column({ name: 'numero_banco', type: 'varchar', length: 20, nullable: true })
  numeroBanco: string | null;

  @Column({ name: 'codigo_contabil', type: 'varchar', length: 100, nullable: true })
  codigoContabil: string | null;

  @Column({ name: 'saldo_atual', type: 'decimal', precision: 15, scale: 2, nullable: true, default: 0 })
  saldoAtual: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
