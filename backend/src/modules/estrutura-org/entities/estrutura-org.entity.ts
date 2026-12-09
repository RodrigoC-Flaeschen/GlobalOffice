/*
 * EstruturaOrgEntity — representa um setor/departamento na estrutura organizacional.
 * escritorio_id referencia a tabela escritorios.
 * coordenador_id referencia a tabela users (UUID).
 * tenant_id null indica registro do usuário master.
 */
import { Column, Entity, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('estrutura_organizacional')
export class EstruturaOrgEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'empresa_id', type: 'int', nullable: true })
  empresaId: number | null;

  @Column({ name: 'escritorio_id', type: 'integer', nullable: true })
  escritorioId: number | null;

  @Column({ type: 'varchar', length: 200 })
  setor: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  sigla: string | null;

  @Column({ name: 'coordenador_id', type: 'uuid', nullable: true })
  coordenadorId: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date | null;
}
