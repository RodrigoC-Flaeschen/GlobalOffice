/*
 * RefreshToken entity — stores long-lived refresh tokens per user.
 */
import { Column, Entity, Index } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';

@Entity('refresh_tokens')
export class RefreshTokenEntity extends SuperEntity {
  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ unique: true, length: 512 })
  token: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
