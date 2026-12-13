/*
 * TwoFaOtpEntity — stores one-time passwords for 2FA via email.
 * Each record is tied to a user login attempt and expires after 10 minutes.
 */
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('two_fa_otp')
export class TwoFaOtpEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  /** Opaque token returned to frontend to identify the pending 2FA session */
  @Column({ length: 255, unique: true })
  token: string;

  /** Impressão digital (SHA-256) do código de 6 números enviado por e-mail. */
  @Column({ length: 64 })
  code: string;

  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt: Date;

  @Column({ default: false })
  used: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;
}
