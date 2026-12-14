import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsString, IsOptional } from 'class-validator';
import { IaConfigEntity } from './entities/ia-config.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { tenantIdOf } from 'src/common/tenant';
import { maskSecret, nextSecretValue } from 'src/common/security/secret-box';
import { assertAdministrador } from '../auth/full-access';

export class IaConfigDto {
  @IsString()
  @IsOptional()
  email: string;

  @IsString()
  @IsOptional()
  token: string;
}

const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const CHATGPT_API_URL = 'https://api.openai.com/v1/chat/completions';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

@Injectable()
export class IaConfigService {
  constructor(
    @InjectRepository(IaConfigEntity)
    private readonly repo: Repository<IaConfigEntity>,
  ) {}

  private tenantWhere(user: JwtPayload, provider: string) {
    return { tenantId: tenantIdOf(user), provider };
  }

  /** Para a tela: a chave nunca volta inteira. */
  async findOne(user: JwtPayload, provider: string): Promise<IaConfigDto> {
    const cfg = await this.loadConfig(user, provider);
    return { email: cfg.email, token: maskSecret(cfg.token) };
  }

  private async loadConfig(user: JwtPayload, provider: string): Promise<IaConfigDto> {
    const record = await this.repo.findOne({ where: this.tenantWhere(user, provider) });
    return { email: record?.email ?? '', token: record?.token ?? '' };
  }

  async save(user: JwtPayload, provider: string, dto: IaConfigDto): Promise<IaConfigDto> {
    assertAdministrador(user, 'a integração de IA');
    const tenantId = tenantIdOf(user);
    let record = await this.repo.findOne({ where: this.tenantWhere(user, provider) });
    if (!record) {
      record = this.repo.create({ tenantId, provider });
    }
    record.email = dto.email ?? '';
    record.token = nextSecretValue(dto.token, record.token);
    await this.repo.save(record);
    return { email: record.email, token: maskSecret(record.token) };
  }

  async testChatgpt(token: string, mensagem: string): Promise<string> {
    const resp = await fetch(CHATGPT_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: mensagem }],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => '');
      throw new BadRequestException(`OpenAI retornou erro ${resp.status}: ${(err || resp.statusText).slice(0, 300)}`);
    }
    const json = await resp.json();
    return json.choices?.[0]?.message?.content ?? 'Sem resposta.';
  }

  async testGemini(token: string, mensagem: string): Promise<string> {
    // A chave vai no cabeçalho (na URL ela aparece em logs de proxies e servidores).
    const resp = await fetch(GEMINI_BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': token },
      body: JSON.stringify({ contents: [{ parts: [{ text: mensagem }] }] }),
      signal: AbortSignal.timeout(30000),
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => '');
      throw new BadRequestException(`Gemini retornou erro ${resp.status}: ${(err || resp.statusText).slice(0, 300)}`);
    }
    const json = await resp.json();
    return json.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Sem resposta.';
  }

  async testClaude(token: string, mensagem: string): Promise<string> {
    const resp = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': token,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 1024,
        messages: [{ role: 'user', content: mensagem }],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => '');
      throw new BadRequestException(`Claude retornou erro ${resp.status}: ${(err || resp.statusText).slice(0, 300)}`);
    }
    const json = await resp.json();
    return json.content?.[0]?.text ?? 'Sem resposta.';
  }

  async test(
    user: JwtPayload,
    provider: string,
    mensagem: string,
  ): Promise<{ resposta: string }> {
    const cfg = await this.loadConfig(user, provider);
    if (!cfg.token) throw new BadRequestException('Token não informado. Salve a configuração antes de testar.');

    const corpo = mensagem?.trim() || 'Olá! Este é um teste de integração do Global Office.';

    let resposta: string;
    if (provider === 'chatgpt') {
      resposta = await this.testChatgpt(cfg.token, corpo);
    } else if (provider === 'gemini') {
      resposta = await this.testGemini(cfg.token, corpo);
    } else if (provider === 'claude') {
      resposta = await this.testClaude(cfg.token, corpo);
    } else {
      throw new BadRequestException(`Provider '${provider}' não suportado.`);
    }

    return { resposta };
  }
}
