/*
 * PlanoContaEntity — plano de contas contábil/financeiro.
 * Tabela: plano_contas
 * Suporta hierarquia com auto-referência (conta_mae_id).
 */
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('plano_contas')
export class PlanoContaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  opcao: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  tipo: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  indice: string | null;

  @Column({ type: 'varchar', length: 300 })
  nome: string;

  @Column({ type: 'int', nullable: true })
  nivel: number | null;

  @Column({ name: 'conta_mae_id', type: 'int', nullable: true })
  contaMaeId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
