/*
 * ModeloNotaEntity — modelos de nota fiscal (NF-e / NFS-e / Recibo).
 * Tabela: fin_modelos_notas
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

@Entity('fin_modelos_notas')
export class ModeloNotaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ type: 'varchar', length: 200 })
  nome: string;

  @Column({ type: 'varchar', length: 20, default: 'NF-e' })
  tipo: string;

  @Column({ type: 'text', nullable: true })
  conteudo: string | null;

  @Column({ type: 'boolean', default: false })
  padrao: boolean;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
