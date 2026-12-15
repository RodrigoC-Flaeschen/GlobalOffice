/*
 * DocumentosDigitalizadosEntity — representa documentos físicos digitalizados.
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('documentos_digitalizados')
export class DocumentosDigitalizadosEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ name: 'tipo_documento', type: 'varchar', length: 100, nullable: true })
  tipoDocumento: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  formato: string | null;

  @Column({ type: 'date', nullable: true })
  recebimento: string | null;

  @Column({ type: 'date', nullable: true })
  devolucao: string | null;

  @Column({ type: 'text', nullable: true })
  observacao: string | null;

  @Column({ name: 'arquivo_path', type: 'varchar', length: 500, nullable: true })
  arquivoPath: string | null;

  @Column({ name: 'arquivo_original_nome', type: 'varchar', length: 300, nullable: true })
  arquivoOriginalNome: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
