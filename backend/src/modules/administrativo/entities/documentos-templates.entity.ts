/*
 * DocumentosTemplatesEntity — representa templates de documentos para geração.
 * tenant_id null indica registro do usuário master (Qualidata).
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('documentos_templates')
export class DocumentosTemplatesEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  titulo: string | null;

  @Column({ type: 'text', nullable: true })
  conteudo: string | null;

  @Column({ name: 'marca_dagua', type: 'varchar', length: 200, nullable: true })
  marcaDagua: string | null;

  @Column({ name: 'marca_dagua_img', type: 'text', nullable: true })
  marcaDaguaImg: string | null;

  @Column({ type: 'text', nullable: true })
  cabecalho: string | null;

  @Column({ name: 'cabecalho_img', type: 'text', nullable: true })
  cabecalhoImg: string | null;

  @Column({ type: 'text', nullable: true })
  rodape: string | null;

  @Column({ name: 'rodape_img', type: 'text', nullable: true })
  rodapeImg: string | null;

  @Column({ name: 'configuracao_folha_id', type: 'int', nullable: true })
  configuracaoFolhaId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
