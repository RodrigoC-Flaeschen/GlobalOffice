/*
 * CRM > Redes sociais: leads que chegam sozinhos.
 * - Formulário do site: a empresa informa o endereço do site e gera uma chave. O site
 *   manda nome, e-mail, celular e mensagem para /api/v1/crm/entrada/site; o lead entra
 *   na primeira coluna do funil, com origem "Site".
 * - Quem recebe: um responsável padrão (sempre o mesmo) ou um rodízio entre usuários.
 *   Sem ninguém disponível, o lead fica sem responsável e os gerentes são avisados.
 * - LGPD: o que a pessoa escreveu fica cifrado; o aviso por e-mail leva só o nome e a
 *   origem do lead.
 * Facebook e Instagram ainda não estão disponíveis (a tela só mostra o quadro).
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { DataSource, In, Repository } from 'typeorm';
import { TenantContext } from '../../common/tenant/tenant-context';
import { encryptSecret } from '../../common/security/secret-box';
import { TenantModulesService } from '../tenant-modules/tenant-modules.service';
import { SmtpService } from '../smtp/smtp.service';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { UserEntity, UserType } from '../users/entities/user.entity';
import { CrmConfigEntity, CrmContatoEntity, CrmLeadEntity } from './crm.entity';
import { CrmService } from './crm.service';
import {
  clienteDaChave,
  dominioDoSite,
  emailValido,
  origemPermitida,
  proximoDoRodizio,
} from './crm-regras';
import type { EntradaSiteDto, RedesConfigDto } from './dto';

const hash = (chave: string) =>
  createHash('sha256').update(chave).digest('hex');
const CHAVE_INVALIDA = 'Chave do site inválida ou desativada.';

@Injectable()
export class CrmRedesService {
  private readonly logger = new Logger(CrmRedesService.name);

  constructor(
    @InjectRepository(CrmConfigEntity)
    private readonly configs: Repository<CrmConfigEntity>,
    @InjectRepository(CrmLeadEntity)
    private readonly leads: Repository<CrmLeadEntity>,
    @InjectRepository(CrmContatoEntity)
    private readonly contatos: Repository<CrmContatoEntity>,
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    private readonly crm: CrmService,
    private readonly tenantModules: TenantModulesService,
    private readonly smtp: SmtpService,
    private readonly notificacoes: NotificacoesService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Tela ──────────────────────────────────────────────────────────────────

  async obter() {
    const cfg = await this.config();
    const comChave = await this.temChave();
    return {
      distribuicao: cfg.distribuicao,
      responsavelPadraoId: cfg.responsavelPadraoId,
      rodizio: cfg.rodizio,
      siteUrl: cfg.siteUrl,
      siteChave: comChave,
      siteChaveEm: cfg.siteChaveEm,
      siteRecebidos: cfg.siteRecebidos,
    };
  }

  async gravar(dto: RedesConfigDto) {
    const ids = [
      ...new Set([
        ...(dto.rodizio ?? []),
        ...(dto.responsavelPadraoId ? [dto.responsavelPadraoId] : []),
      ]),
    ];
    if (ids.length) {
      const achados = await this.users.count({ where: { id: In(ids) } });
      if (achados !== ids.length)
        throw new BadRequestException('Usuário não encontrado.');
    }
    if (dto.distribuicao === 'rodizio' && !dto.rodizio.length)
      throw new BadRequestException(
        'Marque ao menos um usuário para o rodízio.',
      );
    const siteUrl = dto.siteUrl ?? null;
    if (siteUrl && !dominioDoSite(siteUrl))
      throw new BadRequestException('Endereço do site inválido.');
    const atual = await this.config();
    await this.configs.update(
      { id: 1 },
      {
        distribuicao: dto.distribuicao,
        responsavelPadraoId: dto.responsavelPadraoId ?? null,
        rodizio: [...new Set(dto.rodizio)],
        // Trocar o site desliga a chave antiga.
        ...(dominioDoSite(siteUrl) !== dominioDoSite(atual.siteUrl)
          ? { siteUrl, siteChaveHash: null, siteChaveEm: null }
          : { siteUrl }),
      },
    );
    return this.obter();
  }

  /** Gera (ou troca) a chave do site. Ela aparece só desta vez; o banco guarda o hash. */
  async gerarChave(tenantId: string) {
    const cfg = await this.config();
    if (!dominioDoSite(cfg.siteUrl))
      throw new BadRequestException(
        'Informe e grave o endereço do site antes de gerar a chave.',
      );
    const chave = `${tenantId}.${randomBytes(24).toString('base64url')}`;
    await this.configs.update(
      { id: 1 },
      { siteChaveHash: hash(chave), siteChaveEm: new Date() },
    );
    return { chave, ...(await this.obter()) };
  }

  async desativarChave() {
    await this.config();
    await this.configs.update(
      { id: 1 },
      { siteChaveHash: null, siteChaveEm: null },
    );
    return this.obter();
  }

  // ─── Entrada pública (formulário do site) ────────────────────────────────────

  async entradaSite(dto: EntradaSiteDto, origin: string | undefined) {
    const tenantId = clienteDaChave(dto.chave);
    if (!tenantId) throw new UnauthorizedException(CHAVE_INVALIDA);
    // O cliente precisa estar ativo, com o Administrativo e o CRM ligados.
    const [ativo] = await TenantContext.runCentral(() =>
      this.dataSource.query<{ ok: boolean }[]>(
        `SELECT true AS ok FROM tenants WHERE id = $1 AND status = 'ativo'`,
        [tenantId],
      ),
    );
    const liberado =
      !!ativo &&
      (await this.tenantModules.tenantHasModule(tenantId, 'administrativo')) &&
      (await this.tenantModules.tenantHasFeature(tenantId, 'crm'));
    if (!liberado) throw new UnauthorizedException(CHAVE_INVALIDA);

    return TenantContext.runInTenant(tenantId, async () => {
      const cfg = await this.configs.findOne({
        where: { id: 1 },
        select: {
          id: true,
          siteUrl: true,
          siteChaveHash: true,
          distribuicao: true,
          responsavelPadraoId: true,
          rodizio: true,
          ultimoRodizioId: true,
        },
      });
      const esperado = Buffer.from(cfg?.siteChaveHash ?? '', 'utf8');
      const recebido = Buffer.from(hash(dto.chave.trim()), 'utf8');
      if (
        !cfg?.siteChaveHash ||
        esperado.length !== recebido.length ||
        !timingSafeEqual(esperado, recebido)
      )
        throw new UnauthorizedException(CHAVE_INVALIDA);
      if (!origemPermitida(origin, cfg.siteUrl))
        throw new ForbiddenException(
          'Este site não está autorizado a enviar cadastros.',
        );
      if (dto.email && !emailValido(dto.email))
        throw new BadRequestException('E-mail inválido.');
      if (!dto.email && !dto.celular)
        throw new BadRequestException('Informe e-mail ou celular.');

      const responsavelId = await this.distribuir(cfg);
      const estagio = await this.crm.primeiroEstagioDoFunil();
      const texto = [
        dto.assunto ? `Assunto: ${dto.assunto}` : '',
        dto.mensagem ?? '',
      ]
        .filter(Boolean)
        .join('\n\n');
      const lead = await this.leads.save(
        this.leads.create({
          nome: dto.nome.trim(),
          tipo: 'pf',
          email: dto.email ?? null,
          celular: dto.celular ?? null,
          origem: 'Site',
          responsavelId,
          estagioId: estagio.id,
          dadosFormulario: texto ? encryptSecret(texto) : null,
        }),
      );
      await this.contatos.save(
        this.contatos.create({
          leadId: lead.id,
          tipo: 'anotacao',
          texto: 'Lead recebido pelo formulário do site.',
          userId: null,
        }),
      );
      await this.configs.increment({ id: 1 }, 'siteRecebidos', 1);
      await this.avisar(lead.nome, 'Site', responsavelId).catch((e: Error) =>
        this.logger.warn(`Aviso de lead novo não enviado: ${e.message}`),
      );
      return { recebido: true };
    });
  }

  // ─── Apoio ─────────────────────────────────────────────────────────────────

  /** Quem fica com o lead que chegou sozinho (null = ninguém; os gerentes são avisados). */
  private async distribuir(cfg: CrmConfigEntity): Promise<string | null> {
    if (cfg.distribuicao === 'rodizio' && cfg.rodizio.length) {
      const ativos = await this.users.find({
        where: { id: In(cfg.rodizio), isActive: true },
        select: { id: true },
      });
      const proximo = proximoDoRodizio(
        cfg.rodizio,
        new Set(ativos.map((u) => u.id)),
        cfg.ultimoRodizioId,
      );
      if (proximo) {
        await this.configs.update({ id: 1 }, { ultimoRodizioId: proximo });
        return proximo;
      }
    }
    if (
      cfg.responsavelPadraoId &&
      (await this.users.exists({
        where: { id: cfg.responsavelPadraoId, isActive: true },
      }))
    )
      return cfg.responsavelPadraoId;
    return null;
  }

  /** E-mail para o responsável (ou para os gerentes): só o nome e a origem do lead. */
  private async avisar(
    nome: string,
    origem: string,
    responsavelId: string | null,
  ) {
    const destino = await this.users.find({
      where: responsavelId
        ? { id: responsavelId, isActive: true }
        : { tipo: UserType.GERENTE, isActive: true },
      select: { id: true, email: true },
    });
    // Sininho (no banco do cliente) e e-mail; os dois só com o nome e a origem.
    await this.notificacoes.avisar(
      destino.map((u) => u.id),
      {
        origem: 'crm',
        titulo: 'Novo lead no CRM',
        texto: `${nome} (origem: ${origem})${responsavelId ? '' : ', sem responsável'}`,
        link: '/administrativo/crm/leads',
      },
    );
    const emails = destino
      .map((u) => u.email)
      .filter((e) => e && emailValido(e));
    const escapar = (t: string) =>
      t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    void Promise.all(
      emails.map((para) =>
        this.smtp.enviar(
          { isMasterTenant: false },
          {
            para,
            assunto: 'Novo lead no CRM',
            html:
              `<p>Chegou um lead novo no CRM: <strong>${escapar(nome)}</strong> (origem: ${origem}).</p>` +
              `<p>${responsavelId ? 'Ele está com você.' : 'Ele está sem responsável no funil.'}</p>`,
          },
        ),
      ),
    ).catch((e: Error) =>
      this.logger.warn(`E-mail de lead novo não enviado: ${e.message}`),
    );
  }

  private async temChave() {
    const cfg = await this.configs.findOne({
      where: { id: 1 },
      select: { id: true, siteChaveHash: true },
    });
    return !!cfg?.siteChaveHash;
  }

  /** A linha única de configuração; o banco de um cliente novo nasce sem ela. */
  private async config() {
    await this.configs
      .createQueryBuilder()
      .insert()
      .values({ id: 1 })
      .orIgnore()
      .execute();
    return this.configs.findOneOrFail({ where: { id: 1 } });
  }
}
