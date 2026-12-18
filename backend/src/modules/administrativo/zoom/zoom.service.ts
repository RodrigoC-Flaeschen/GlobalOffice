/*
 * Reunião virtual pelo ZOOM: guarda os dados da conta do cliente e cria a reunião pela
 * API do ZOOM (Server-to-Server OAuth), devolvendo o link para o compromisso da agenda.
 * Documentação: https://developers.zoom.us/docs/internal-apps/s2s-oauth/
 */
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { maskSecret, nextSecretValue } from 'src/common/security/secret-box';
import { ZoomConfigEntity } from './zoom-config.entity';
import { CriarReuniaoDto, ZoomConfigDto } from './zoom.dto';
import { pedidoReuniao } from './zoom-regras';

const URL_TOKEN = 'https://zoom.us/oauth/token';
const URL_API = 'https://api.zoom.us/v2';
const TEMPO_LIMITE = 15_000;

@Injectable()
export class ZoomService {
  private readonly log = new Logger(ZoomService.name);

  constructor(
    @InjectRepository(ZoomConfigEntity)
    private readonly repo: Repository<ZoomConfigEntity>,
  ) {}

  private async atual() {
    return (
      (await this.repo.findOne({ where: { id: 1 } })) ??
      this.repo.create({ id: 1, ativo: false })
    );
  }

  async config() {
    const c = await this.atual();
    return {
      accountId: c.accountId ?? '',
      clientId: c.clientId ?? '',
      clientSecret: maskSecret(c.clientSecret),
      ativo: c.ativo,
    };
  }

  async gravar(dto: ZoomConfigDto) {
    const c = await this.atual();
    c.accountId = dto.accountId?.trim() || null;
    c.clientId = dto.clientId?.trim() || null;
    c.clientSecret = nextSecretValue(dto.clientSecret, c.clientSecret) || null;
    c.ativo = dto.ativo ?? c.ativo;
    if (c.ativo && (!c.accountId || !c.clientId || !c.clientSecret)) {
      throw new BadRequestException(
        'Para ativar, preencha Account ID, Client ID e Client Secret.',
      );
    }
    await this.repo.save(c);
    return this.config();
  }

  /** Cria a reunião no ZOOM e devolve o link para o cliente entrar. */
  async criarReuniao(dto: CriarReuniaoDto) {
    const c = await this.atual();
    if (!c.ativo || !c.accountId || !c.clientId || !c.clientSecret) {
      throw new BadRequestException(
        'O ZOOM não está configurado. Peça ao administrador para preencher Configurações > Configurar ZOOM.',
      );
    }
    const token = await this.token(c.accountId, c.clientId, c.clientSecret);
    const r = await this.chamar(`${URL_API}/users/me/meetings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(pedidoReuniao(dto)),
    });
    if (!r.ok) {
      this.log.warn(`ZOOM recusou a criação da reunião (HTTP ${r.status}).`);
      throw new BadGatewayException(
        'O ZOOM recusou a criação da reunião. Confira se o app tem permissão para criar reuniões.',
      );
    }
    const reuniao = (await r.json()) as { id?: number; join_url?: string };
    if (!reuniao.join_url)
      throw new BadGatewayException('O ZOOM não devolveu o link da reunião.');
    return { id: reuniao.id ?? null, link: reuniao.join_url };
  }

  private async token(
    accountId: string,
    clientId: string,
    clientSecret: string,
  ) {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const r = await this.chamar(URL_TOKEN, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'account_credentials',
        account_id: accountId,
      }).toString(),
    });
    if (!r.ok) {
      this.log.warn(`ZOOM recusou os dados da conta (HTTP ${r.status}).`);
      throw new BadGatewayException(
        'O ZOOM recusou os dados da conta. Confira Account ID, Client ID e Client Secret.',
      );
    }
    const { access_token } = (await r.json()) as { access_token?: string };
    if (!access_token)
      throw new BadGatewayException('O ZOOM não devolveu a autorização.');
    return access_token;
  }

  private async chamar(url: string, init: RequestInit) {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(TEMPO_LIMITE),
      });
    } catch {
      throw new BadGatewayException(
        'Não foi possível falar com o ZOOM agora. Tente de novo em instantes.',
      );
    }
  }
}
