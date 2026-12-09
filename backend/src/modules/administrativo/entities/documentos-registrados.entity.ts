/*
 * DocumentosRegistradosEntity — representa documentos gerados a partir de templates.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('documentos_registrados')
export class DocumentosRegistradosEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  processo: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  titulo: string | null;

  @Column({ type: 'text', nullable: true })
  conteudo: string | null;

  @Column({ name: 'data_geracao', type: 'date', nullable: true })
  dataGeracao: string | null;

  @Column({ name: 'template_id', type: 'int', nullable: true })
  templateId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
