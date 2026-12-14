import { secretColumn } from 'src/common/security/secret-box';
import { Column, Entity, CreateDateColumn, UpdateDateColumn, PrimaryGeneratedColumn, Index } from 'typeorm';

@Entity('ia_configs')
@Index(['tenantId', 'provider'], { unique: true })
export class IaConfigEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ length: 50 })
  provider: string;

  @Column({ length: 255, default: '' })
  email: string;

  /** Guardado criptografado (ver secret-box.ts). */
  @Column({ type: 'text', default: '', transformer: secretColumn })
  token: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
