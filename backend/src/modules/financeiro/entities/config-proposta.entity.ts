/*
 * ConfigPropostaEntity — configuração de numeração de propostas do cliente.
 * Tabela: fin_config_propostas (um registro por cliente)
 * Suporta soft delete via deleted_at.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_config_propostas')
export class ConfigPropostaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'numero_atual', type: 'varchar', length: 30, default: '1' })
  numeroAtual: string;

  @Column({ name: 'formato_numeracao', type: 'varchar', length: 100, default: 'PROP-{numero}/{ano}' })
  formatoNumeracao: string;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
