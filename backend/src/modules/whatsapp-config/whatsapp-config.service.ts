import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsString, IsOptional } from 'class-validator';
import { WhatsappConfigEntity } from './entities/whatsapp-config.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { WhatsappLogsService } from '../whatsapp-logs/whatsapp-logs.service';
import { tenantIdOf } from 'src/common/tenant';
import { maskSecret, nextSecretValue } from 'src/common/security/secret-box';
import { assertAdministrador } from '../auth/full-access';

const WHATICKET_ENDPOINT = 'https://api.siwhaticket.com.br/api/messages/send';

export class WhatsappConfigDto {
  @IsString()
  @IsOptional()
  telefone: string;

  @IsString()
  @IsOptional()
  token: string;
}

@Injectable()
export class WhatsappConfigService {
  constructor(
    @InjectRepository(WhatsappConfigEntity)
    private readonly repo: Repository<WhatsappConfigEntity>,
    private readonly logs: WhatsappLogsService,
  ) {}

  private tenantWhere(user: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(user) };
  }

  /** Para a tela: o token nunca volta inteiro. */
  async findOne(user: JwtPayload): Promise<WhatsappConfigDto> {
    const cfg = await this.loadConfig(user);
    return { telefone: cfg.telefone, token: maskSecret(cfg.token) };
  }

  /** Uso interno (envio de mensagens): token real. */
  private async loadConfig(user: JwtPayload): Promise<WhatsappConfigDto> {
    const record = await this.repo.findOne({ where: this.tenantWhere(user) });
    return { telefone: record?.telefone ?? '', token: record?.token ?? '' };
  }

  async save(user: JwtPayload, dto: WhatsappConfigDto): Promise<WhatsappConfigDto> {
    assertAdministrador(user, 'a integração do WhatsApp');
    const tenantId = tenantIdOf(user);
    let record = await this.repo.findOne({ where: this.tenantWhere(user) });
    if (!record) {
      record = this.repo.create({ tenantId });
    }
    record.telefone = dto.telefone ?? '';
    record.token = nextSecretValue(dto.token, record.token);
    await this.repo.save(record);
    return { telefone: record.telefone, token: maskSecret(record.token) };
  }

  async clear(user: JwtPayload): Promise<WhatsappConfigDto> {
    assertAdministrador(user, 'a integração do WhatsApp');
    const record = await this.repo.findOne({ where: this.tenantWhere(user) });
    if (record) {
      record.telefone = '';
      record.token = '';
      await this.repo.save(record);
    }
    return { telefone: '', token: '' };
  }

  async test(
    user: JwtPayload,
    destinatario?: string,
    mensagem?: string,
  ): Promise<{ success: boolean; message: string }> {
    const cfg = await this.loadConfig(user);

    if (!cfg.token) throw new BadRequestException('Token não informado. Salve a configuração antes de testar.');

    const para = destinatario?.trim() || cfg.telefone;
    if (!para) throw new BadRequestException('Informe o número do destinatário.');

    const corpo = mensagem?.trim() || '✅ Teste de integração Global Office — Configuração funcionando!';
    const solicitacaoAt = new Date();

    try {
      const response = await fetch(WHATICKET_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.token}`,
        },
        body: JSON.stringify({ number: para, body: corpo }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const ocorrencia = `Erro ${response.status}: ${errText || response.statusText}`;
        await this.logs.registrar({ user, destinatario: para, mensagem: corpo, solicitacaoAt, ocorrencia }).catch(() => {});
        throw new BadRequestException(`API retornou erro ${response.status}: ${errText || response.statusText}`);
      }

      const envioAt = new Date();
      await this.logs.registrar({ user, destinatario: para, mensagem: corpo, solicitacaoAt, envioAt, ocorrencia: 'Mensagem enviada com sucesso' }).catch(() => {});
      return { success: true, message: `Mensagem enviada com sucesso para ${para}!` };
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(`Falha ao conectar com a API Whaticket: ${err?.message ?? 'erro desconhecido'}`);
    }
  }

  async testFile(
    user: JwtPayload,
    destinatario: string,
    arquivo: Express.Multer.File,
    mensagem?: string,
  ): Promise<{ success: boolean; message: string }> {
    const cfg = await this.loadConfig(user);

    if (!cfg.token) throw new BadRequestException('Token não informado.');
    if (!destinatario?.trim()) throw new BadRequestException('Informe o número do destinatário.');
    if (!arquivo) throw new BadRequestException('Nenhum arquivo enviado.');

    const solicitacaoAt = new Date();
    const dest = destinatario.trim();

    try {
      // 1) Envia o texto primeiro (se informado) — sem log separado, será consolidado com o arquivo
      if (mensagem?.trim()) {
        const textResp = await fetch(WHATICKET_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.token}`,
          },
          body: JSON.stringify({ number: dest, body: mensagem.trim() }),
          signal: AbortSignal.timeout(15000),
        });
        if (!textResp.ok) {
          const errText = await textResp.text().catch(() => '');
          throw new BadRequestException(`Erro ao enviar texto: ${errText || textResp.statusText}`);
        }
      }

      // 2) Envia o arquivo
      const formData = new FormData();
      formData.append('number', dest);
      formData.append('medias', new Blob([new Uint8Array(arquivo.buffer)], { type: arquivo.mimetype }), arquivo.originalname);

      const fileResp = await fetch(WHATICKET_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.token}` },
        body: formData,
        signal: AbortSignal.timeout(30000),
      });

      if (!fileResp.ok) {
        const errText = await fileResp.text().catch(() => '');
        throw new BadRequestException(`Erro ao enviar arquivo: ${errText || fileResp.statusText}`);
      }

      // Registro único consolidando mensagem + arquivo
      await this.logs.registrar({
        user,
        destinatario: dest,
        mensagem: mensagem?.trim() || null,
        arquivo: arquivo.originalname,
        solicitacaoAt,
        envioAt: new Date(),
        ocorrencia: 'Arquivo enviado com sucesso',
      }).catch(() => {});
      return { success: true, message: `Arquivo "${arquivo.originalname}" enviado com sucesso para ${dest}!` };
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(`Falha ao enviar: ${err?.message ?? 'erro desconhecido'}`);
    }
  }

  /** Envia mensagem WhatsApp via Whaticket (uso interno por outros módulos). */
  async sendMessage(user: JwtPayload, to: string, body: string): Promise<void> {
    const cfg = await this.loadConfig(user);
    if (!cfg.token) return;

    await fetch(WHATICKET_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({ number: to, body }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => {});
  }
}
