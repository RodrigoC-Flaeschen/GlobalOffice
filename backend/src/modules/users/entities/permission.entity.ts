import { Column, Entity, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { ProfileEntity } from './profile.entity';

@Entity('permissions')
@Unique(['profileId', 'moduleCode'])
export class PermissionEntity extends SuperEntity {
  @Column({ name: 'profile_id' })
  profileId: number;

  @Column({ name: 'module_code', length: 60 })
  moduleCode: string;

  @Column({ name: 'can_view', default: false })
  canView: boolean;

  @Column({ name: 'can_create', default: false })
  canCreate: boolean;

  @Column({ name: 'can_edit', default: false })
  canEdit: boolean;

  @Column({ name: 'can_delete', default: false })
  canDelete: boolean;

  @ManyToOne(() => ProfileEntity, (p) => p.permissions)
  @JoinColumn({ name: 'profile_id' })
  profile?: ProfileEntity;
}
