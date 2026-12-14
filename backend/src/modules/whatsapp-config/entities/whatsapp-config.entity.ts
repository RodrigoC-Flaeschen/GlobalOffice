import { secretColumn } from 'src/common/security/secret-box';
import { Column, Entity, CreateDateColumn, UpdateDateColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('whatsapp_configs')
export class WhatsappConfigEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false, unique: true })
  tenantId: string;

  @Column({ length: 500, default: '' })
  url: string;

  @Column({ length: 50, default: '' })
  telefone: string;

  /** Guardado criptografado (ver secret-box.ts). */
  @Column({ type: 'text', default: '', transformer: secretColumn })
  token: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
