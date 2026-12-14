import { Column, Entity } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { secretColumn } from 'src/common/security/secret-box';

@Entity('smtp_configs')
export class SmtpConfigEntity extends SuperEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ length: 255, default: '' })
  remetente: string;

  @Column({ name: 'nome_padrao', length: 255, default: '' })
  nomePadrao: string;

  @Column({ length: 255, default: '' })
  host: string;

  @Column({ type: 'int', default: 587 })
  porta: number;

  @Column({ length: 255, default: '' })
  usuario: string;

  /** Guardada criptografada (ver secret-box.ts). */
  @Column({ type: 'text', default: '', transformer: secretColumn })
  senha: string;

  @Column({ name: 'copia_automatica', type: 'boolean', default: false })
  copiaAutomatica: boolean;

  /** Desliga a conferência do certificado do servidor de e-mail (ver smtp-tls.ts). */
  @Column({ name: 'ignorar_certificado', type: 'boolean', default: false })
  ignorarCertificado: boolean;
}
