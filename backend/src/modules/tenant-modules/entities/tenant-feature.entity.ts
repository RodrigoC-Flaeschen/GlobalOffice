import { Column, Entity, Unique } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { ModuleCode } from './tenant-module.entity';

@Entity('tenant_features')
@Unique(['tenantId', 'moduleCode', 'featureKey'])
export class TenantFeatureEntity extends SuperEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'module_code', type: 'enum', enum: ModuleCode })
  moduleCode: ModuleCode;

  @Column({ name: 'feature_key', length: 80 })
  featureKey: string;

  @Column({ name: 'is_active', default: false })
  isActive: boolean;
}
