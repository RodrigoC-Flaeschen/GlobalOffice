import { Column, Entity } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';

@Entity('tabelas_itens')
export class TabelaItemEntity extends SuperEntity {
  @Column({ length: 80 })
  tipo: string;

  /** Item global (tabela fiscal do governo), mantido pela Qualidata. */
  @Column({ type: 'boolean', default: false })
  global: boolean;

  @Column({ length: 300 })
  descricao: string;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Column({ name: 'parent_id', type: 'int', nullable: true })
  parentId: number | null;

  @Column({ type: 'varchar', length: 30, nullable: true, default: null })
  codigo: string | null;
}
