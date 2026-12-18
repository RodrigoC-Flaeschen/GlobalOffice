/*
 * Dados da conta ZOOM do cliente (app "Server-to-Server OAuth"). O Client Secret fica
 * cifrado no banco. Uma linha só (id = 1).
 * Tabela: zoom_config
 */
import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { secretColumn } from 'src/common/security/secret-box';

@Entity('zoom_config')
export class ZoomConfigEntity {
  @PrimaryColumn({ type: 'int', default: 1 })
  id: number;

  @Column({ name: 'account_id', type: 'varchar', length: 100, nullable: true })
  accountId: string | null;

  @Column({ name: 'client_id', type: 'varchar', length: 100, nullable: true })
  clientId: string | null;

  @Column({
    name: 'client_secret',
    type: 'text',
    nullable: true,
    transformer: secretColumn,
  })
  clientSecret: string | null;

  @Column({ type: 'boolean', default: false })
  ativo: boolean;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
