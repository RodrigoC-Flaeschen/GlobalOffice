import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('tarefas_documentos')
export class TarefasDocumentosEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'tarefa_id', type: 'int' })
  tarefaId: number;

  @Column({ name: 'data_registro', type: 'date', nullable: true })
  dataRegistro: string | null;

  @Column({ name: 'tipo_documento', type: 'varchar', length: 200, nullable: true })
  tipoDocumento: string | null;

  @Column({ name: 'descricao_documento', type: 'text', nullable: true })
  descricaoDocumento: string | null;

  @Column({ name: 'arquivo_nome', type: 'varchar', length: 500, nullable: true })
  arquivoNome: string | null;

  @Column({ name: 'arquivo_path', type: 'varchar', length: 1000, nullable: true })
  arquivoPath: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
