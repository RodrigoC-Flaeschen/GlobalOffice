import { Column, Entity, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { TenantEntity } from 'src/modules/tenants/entities/tenant.entity';

export enum ModuleCode {
  CADASTROS = 'cadastros',
  JURIDICO = 'juridico',
  FINANCEIRO = 'financeiro',
  ADMINISTRATIVO = 'administrativo',
  TABELAS = 'tabelas',
  WHATSAPP = 'whatsapp',
  IA = 'ia',
}

@Entity('tenant_modules')
@Unique(['tenantId', 'moduleCode'])
export class TenantModuleEntity extends SuperEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'module_code', type: 'enum', enum: ModuleCode })
  moduleCode: ModuleCode;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'jsonb', nullable: true })
  config: Record<string, unknown> | null;

  @ManyToOne(() => TenantEntity)
  @JoinColumn({ name: 'tenant_id' })
  tenant?: TenantEntity;
}
