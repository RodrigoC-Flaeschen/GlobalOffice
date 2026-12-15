import { secretColumn } from 'src/common/security/secret-box';
import { Column, Entity, CreateDateColumn, UpdateDateColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('ia_configs')
export class IaConfigEntity {
  @PrimaryGeneratedColumn()
  id: number;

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
