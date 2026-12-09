import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('configuracoes_folha')
export class ConfiguracoesFolhaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 300 })
  nome: string;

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

  @Column({ name: 'cabecalho_img_altura', type: 'int', nullable: true, default: 80 })
  cabecalhoImgAltura: number | null;

  @Column({ name: 'rodape_img_altura', type: 'int', nullable: true, default: 80 })
  rodapeImgAltura: number | null;

  @Column({ name: 'marca_dagua_img_tamanho', type: 'int', nullable: true, default: 160 })
  marcaDaguaImgTamanho: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
