/* Jurisprudências guardadas pelo escritório. */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

const ref = (name: string) => Column({ name, type: 'int', nullable: true });
const data = (name: string) => Column({ name, type: 'date', nullable: true });
const texto = (name: string, length = 255) =>
  Column({ name, type: 'varchar', length, nullable: true });

@Entity('jur_jurisprudencias')
export class JurisprudenciaEntity {
  @PrimaryGeneratedColumn() id: number;
  @ref('ramo_direito_id') ramoDireitoId: number | null;
  @ref('classe_processo_id') classeProcessoId: number | null;
  @ref('orgao_julgador_id') orgaoJulgadorId: number | null;
  @ref('relator_id') relatorId: number | null;
  @data('data_julgamento') dataJulgamento: string | null;
  @data('data_publicacao') dataPublicacao: string | null;
  @texto('publicacao', 100) publicacao: string | null;
  @Column({ type: 'text' }) ementa: string;
  @Column({ type: 'text', nullable: true }) decisao: string | null;
  @texto('acordao_nome') acordaoNome: string | null;
  @texto('acordao_path') acordaoPath: string | null;
  @texto('acordao_mime', 100) acordaoMime: string | null;
  @Column({ name: 'acordao_size', type: 'int', nullable: true })
  acordaoSize: number | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}
