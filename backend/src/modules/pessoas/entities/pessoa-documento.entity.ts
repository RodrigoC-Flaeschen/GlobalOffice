import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { PessoaEntity } from './pessoa.entity';

@Entity('pessoa_documentos')
export class PessoaDocumentoEntity extends SuperEntity {
  @Column({ name: 'pessoa_id' })
  pessoaId: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar' })
  nome: string;

  @Column({ name: 'tipo_documento', type: 'varchar', nullable: true })
  tipoDocumento: string | null;

  @Column({ type: 'text', nullable: true })
  observacao: string | null;

  @Column({ name: 'arquivo_nome', type: 'varchar', nullable: true })
  arquivoNome: string | null;

  @Column({ name: 'arquivo_path', type: 'varchar', nullable: true })
  arquivoPath: string | null;

  @Column({ name: 'arquivo_size', type: 'int', nullable: true })
  arquivoSize: number | null;

  @Column({ name: 'arquivo_mime', type: 'varchar', nullable: true })
  arquivoMime: string | null;

  @Column({ name: 'data_registro', type: 'date', nullable: true })
  dataRegistro: string | null;

  @Column({ type: 'varchar', length: 50, default: 'geral' })
  categoria: string;

  @ManyToOne(() => PessoaEntity)
  @JoinColumn({ name: 'pessoa_id' })
  pessoa: PessoaEntity;
}
