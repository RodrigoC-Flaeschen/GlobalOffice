/*
 * PropostaItemEntity — itens de uma proposta, discriminados por tipo
 * ('proposta' | 'implantacao'). Tabela: fin_proposta_itens
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('fin_proposta_itens')
export class PropostaItemEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'proposta_id', type: 'int' })
  propostaId: number;

  @Column({ type: 'varchar', length: 20 })
  tipo: string;

  @Column({ type: 'varchar', length: 255 })
  item: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 1 })
  qtd: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  valor: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  desconto: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
