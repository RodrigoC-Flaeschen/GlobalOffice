/*
 * Plano de cobrança ASAAS por módulo e modalidade, ligado a um serviço do cadastro.
 * Tabela: fin_planos_asaas (soft delete via deleted_at).
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_planos_asaas')
export class PlanoAsaasEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 30 })
  modulo: string;

  @Column({ type: 'varchar', length: 30 })
  modalidade: string;

  @Column({ name: 'servico_id', type: 'int', nullable: true })
  servicoId: number | null;

  @Column({ name: 'descricao_comercial', type: 'text', nullable: true })
  descricaoComercial: string | null;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
