/*
 * Quadro societário da empresa, com o nome usado para buscar as publicações no DJEN
 * e o e-mail que recebe essas publicações.
 * Tabela: empresa_socios (soft delete via deleted_at).
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('empresa_socios')
export class EmpresaSocioEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'empresa_id', type: 'int' })
  empresaId: number;

  @Column({ type: 'varchar', length: 200 })
  nome: string;

  @Column({ name: 'nome_busca', type: 'varchar', length: 200, nullable: true })
  nomeBusca: string | null;

  @Column({ type: 'varchar', length: 11, nullable: true })
  cpf: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ name: 'buscar_djen', type: 'boolean', default: false })
  buscarDjen: boolean;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
