import { Column, Entity, OneToMany } from 'typeorm';
import { SuperWithSoftDeleteEntity } from 'src/database/entities/super-with-soft-delete.entity';
import { PermissionEntity } from './permission.entity';

@Entity('profiles')
export class ProfileEntity extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ length: 100 })
  nome: string;

  @Column({ type: 'text', nullable: true })
  descricao: string;

  @OneToMany(() => PermissionEntity, (p) => p.profile, { cascade: true, eager: false })
  permissions?: PermissionEntity[];
}
