/*
 * EmailService — sends transactional emails via nodemailer.
 * SMTP config is loaded from the smtp_configs table (configured via the SMTP page).
 * Falls back gracefully (logs warning) when no config is found.
 */
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as nodemailer from 'nodemailer';
import { smtpTls } from 'src/modules/smtp/smtp-tls';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { MasterTenantService, TenantContext } from 'src/common/tenant';

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  html: string;
  tenantId?: string | null;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    @InjectRepository(SmtpConfigEntity)
    private readonly smtpRepo: Repository<SmtpConfigEntity>,
    private readonly masterTenant: MasterTenantService,
  ) {}

  private async getConfig(tenantId?: string | null): Promise<SmtpConfigEntity | null> {
    if (tenantId) {
      const tenantConfig = await this.smtpRepo.findOne({ where: { tenantId } });
      if (tenantConfig?.host) return tenantConfig;
    }
    // Fallback: SMTP da Qualidata (antes gravado com tenant_id NULL).
    const masterId = await this.masterTenant.getId();
    if (!masterId) return null;
    // O SMTP da Qualidata fica no banco central.
    const masterConfig = await TenantContext.runCentral(() =>
      this.smtpRepo.findOne({ where: { tenantId: masterId } }),
    );
    return masterConfig?.host ? masterConfig : null;
  }

  async send(opts: SendMailOptions): Promise<void> {
    const config = await this.getConfig(opts.tenantId);
    if (!config) {
      this.logger.warn('SMTP não configurado — email não enviado. Configure em Cadastros → Configuração de SMTP.');
      this.logger.log(`[DEV] Para: ${opts.to} | Assunto: ${opts.subject}`);
      return;
    }

    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.porta,
      secure: config.porta === 465,
      auth: config.usuario ? { user: config.usuario, pass: config.senha } : undefined,
      tls: smtpTls(config),
      // Sem criptografia o envio é recusado (impede que alguém no caminho tire o STARTTLS).
      requireTLS: Number(config.porta || 587) !== 465,
    });

    const to = Array.isArray(opts.to) ? opts.to : [opts.to];
    const cc = config.copiaAutomatica ? config.remetente : undefined;

    await transporter.sendMail({
      from: config.remetente
        ? `"${config.nomePadrao || 'Global Office'}" <${config.remetente}>`
        : '"Global Office" <noreply@globaloffice.com.br>',
      to,
      cc,
      subject: opts.subject,
      html: opts.html,
    });
  }

  async sendPasswordResetEmail(to: string, resetUrl: string, userName: string): Promise<void> {
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toLocaleString('pt-BR');
    await this.send({
      to,
      subject: 'Recuperação de senha — Global Office',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #0d1f3d; padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">Global Office</h1>
          </div>
          <div style="padding: 30px; background: #f9fafb;">
            <p>Olá, <strong>${userName}</strong></p>
            <p>Recebemos uma solicitação para redefinir a senha da sua conta no Global Office.</p>
            <p>Clique no botão abaixo para criar uma nova senha. Este link é válido por <strong>2 horas</strong>.</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}"
                 style="background: #1e54b7; color: white; padding: 14px 28px;
                        text-decoration: none; border-radius: 6px; font-weight: bold;">
                Redefinir Senha
              </a>
            </div>
            <p style="color: #6b7280; font-size: 14px;">
              Se você não solicitou a redefinição de senha, ignore este e-mail.
              Sua senha permanecerá a mesma.
            </p>
            <p style="color: #6b7280; font-size: 14px;">O link expira em: ${expiresAt}</p>
          </div>
        </div>
      `,
    });
  }
}
