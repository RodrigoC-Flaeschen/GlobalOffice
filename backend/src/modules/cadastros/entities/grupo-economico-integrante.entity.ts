import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('grupo_economico_integrantes')
export class GrupoEconomicoIntegranteEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'grupo_economico_id', type: 'int' })
  grupoEconomicoId: number;

  @Column({ name: 'grupo_economico_nome', type: 'varchar', length: 300, nullable: true })
  grupoEconomicoNome: string | null;

  @Column({ name: 'empresa_id', type: 'int' })
  empresaId: number;

  @Column({ name: 'empresa_nome', type: 'varchar', length: 300, nullable: true })
  empresaNome: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
