import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as nodemailer from 'nodemailer';
import { smtpTls } from 'src/modules/smtp/smtp-tls';
import { SmtpConfigEntity } from './entities/smtp-config.entity';
import { SmtpConfigDto, SmtpTestDto } from './dto/smtp-config.dto';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { maskSecret, nextSecretValue } from 'src/common/security/secret-box';
import { assertAdministrador } from '../auth/full-access';
import { assertHostSmtpPermitido } from './smtp-host';
import { TenantContext } from 'src/common/tenant';

function esc(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

@Injectable()
export class SmtpService {
  constructor(
    @InjectRepository(SmtpConfigEntity)
    private readonly repo: Repository<SmtpConfigEntity>,
  ) {}

  /** Configuração do banco atual (cada cliente tem a dele, no próprio banco). */
  private registro(): Promise<SmtpConfigEntity | null> {
    return this.repo.findOne({ where: {}, order: { id: 'ASC' } });
  }

  async findOne(): Promise<SmtpConfigDto> {
    const record = await this.registro();
    if (!record) {
      return { remetente: '', nomePadrao: '', host: '', porta: 587, usuario: '', senha: '', copiaAutomatica: false };
    }
    return {
      remetente: record.remetente,
      nomePadrao: record.nomePadrao,
      host: record.host,
      porta: record.porta,
      usuario: record.usuario,
      // A senha nunca volta para a tela: só a máscara (salvar com a máscara mantém a atual).
      senha: maskSecret(record.senha),
      copiaAutomatica: record.copiaAutomatica,
      ignorarCertificado: record.ignorarCertificado ?? false,
    };
  }

  async save(user: JwtPayload, dto: SmtpConfigDto): Promise<SmtpConfigDto> {
    assertAdministrador(user, 'a configuração de e-mail (SMTP)');
    let record = await this.registro();
    if (!record) {
      record = this.repo.create({});
    }
    record.remetente = dto.remetente ?? '';
    record.nomePadrao = dto.nomePadrao ?? '';
    record.host = dto.host ?? '';
    record.porta = Number(dto.porta) || 587;
    record.usuario = dto.usuario ?? '';
    record.senha = nextSecretValue(dto.senha, record.senha);
    record.copiaAutomatica = Boolean(dto.copiaAutomatica);
    record.ignorarCertificado = Boolean(dto.ignorarCertificado);
    await this.repo.save(record);
    return this.findOne();
  }

  async test(user: JwtPayload, dto: SmtpTestDto): Promise<{ success: boolean; message: string }> {
    assertAdministrador(user, 'a configuração de e-mail (SMTP)');
    if (!dto.host) throw new BadRequestException('Host SMTP não informado. Salve a configuração antes de testar.');
    await assertHostSmtpPermitido(dto.host, Number(dto.porta) || 587);
    // Senha não alterada na tela (máscara ou vazia): usa a que está guardada.
    const salvo = await this.registro();
    dto = { ...dto, senha: nextSecretValue(dto.senha || undefined, salvo?.senha) };
    try {
      const transporter = nodemailer.createTransport({
        host: dto.host,
        port: Number(dto.porta) || 587,
        secure: Number(dto.porta) === 465,
        auth: dto.usuario ? { user: dto.usuario, pass: dto.senha } : undefined,
        tls: smtpTls(dto),
        // Sem criptografia o envio é recusado (impede que alguém no caminho tire o STARTTLS).
        requireTLS: Number(dto.porta || 587) !== 465,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
      });

      const from = dto.remetente
        ? `"${dto.nomePadrao || 'Global Office'}" <${dto.remetente}>`
        : '"Global Office" <noreply@globaloffice.com.br>';

      await transporter.sendMail({
        from,
        to: dto.destinatario,
        subject: 'Teste de configuração SMTP — Global Office',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #0d1f3d; padding: 24px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Global Office</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb; border: 1px solid #e5e7eb;">
              <h2 style="color: #111827; margin-top: 0;">✅ Configuração SMTP funcionando!</h2>
              <p style="color: #374151;">Este e-mail confirma que a configuração do servidor de envio está correta.</p>
              <table style="margin-top: 16px; border-collapse: collapse; width: 100%;">
                <tr><td style="padding: 6px 12px; color: #6b7280; font-size: 13px;">Servidor:</td><td style="padding: 6px 12px; color: #111827; font-size: 13px;">${esc(dto.host)}</td></tr>
                <tr><td style="padding: 6px 12px; color: #6b7280; font-size: 13px;">Porta:</td><td style="padding: 6px 12px; color: #111827; font-size: 13px;">${esc(dto.porta ?? 587)}</td></tr>
                <tr><td style="padding: 6px 12px; color: #6b7280; font-size: 13px;">Remetente:</td><td style="padding: 6px 12px; color: #111827; font-size: 13px;">${esc(dto.remetente || '(não informado)')}</td></tr>
              </table>
            </div>
            <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 16px;">Global Office — Sistema de Gestão</p>
          </div>
        `,
      });

      return { success: true, message: `E-mail de teste enviado para ${dto.destinatario}` };
    } catch (err: any) {
      throw new BadRequestException(`Falha ao enviar e-mail de teste: ${String(err?.message ?? 'erro desconhecido').slice(0, 300)}`);
    }
  }

  /**
   * Envia um e-mail pelo SMTP do cliente; sem SMTP próprio, usa o da Qualidata (banco
   * central), como já faz o e-mail da agenda de atendimento. Usado pelo CRM.
   */
  async enviar(
    user: Pick<JwtPayload, 'isMasterTenant'>,
    msg: {
      para: string;
      assunto: string;
      html: string;
      nomeRemetente?: string;
      responderPara?: string;
    },
  ): Promise<void> {
    const umRegistro = { where: {}, order: { id: 'ASC' as const } };
    let cfg = await this.repo.findOne(umRegistro);
    if (!cfg?.host && !user.isMasterTenant) {
      cfg =
        (await TenantContext.runCentral(() => this.repo.findOne(umRegistro))) ??
        cfg;
    }
    if (!cfg?.host) {
      throw new BadRequestException(
        'Nenhuma configuração de e-mail (SMTP). Configure em "Config. de SMTP" antes de enviar.',
      );
    }
    await assertHostSmtpPermitido(cfg.host, Number(cfg.porta) || 587);
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.porta) || 587,
      secure: Number(cfg.porta) === 465,
      auth: cfg.usuario ? { user: cfg.usuario, pass: cfg.senha } : undefined,
      tls: smtpTls(cfg),
      requireTLS: Number(cfg.porta || 587) !== 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });
    const nome = (
      msg.nomeRemetente ||
      cfg.nomePadrao ||
      'Global Office'
    ).replace(/"/g, '');
    try {
      await transporter.sendMail({
        from: `"${nome}" <${cfg.remetente || 'noreply@globaloffice.com.br'}>`,
        replyTo: msg.responderPara || undefined,
        to: msg.para,
        subject: msg.assunto,
        html: msg.html,
      });
    } catch (err) {
      throw new BadRequestException(
        `Falha ao enviar o e-mail: ${String((err as Error)?.message ?? 'erro desconhecido').slice(0, 300)}`,
      );
    }
  }
}
