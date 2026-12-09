/*
 * ExtratoBancarioEntity — linhas do extrato bancário importadas de arquivo OFX.
 * Tabela: fin_extrato_bancario
 * Suporta soft delete via deleted_at e isolamento multi-tenant via tenant_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_extrato_bancario')
export class ExtratoBancarioEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'conta_id', type: 'int', nullable: true })
  contaId: number | null;

  @Column({ type: 'date' })
  data: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  descricao: string | null;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  valor: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  fitid: string | null;

  @Column({ name: 'numero_documento', type: 'varchar', length: 50, nullable: true })
  numeroDocumento: string | null;

  @Column({ type: 'boolean', default: false })
  conciliado: boolean;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
