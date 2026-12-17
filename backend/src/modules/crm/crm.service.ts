/*
 * CRM (Administrativo, módulo exclusivo): leads, funil, histórico de contatos,
 * converter em cliente, estágios e mensagens padrão, e envio por WhatsApp ou e-mail.
 */
import { decryptSecret } from '../../common/security/secret-box';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserEntity } from '../users/entities/user.entity';
import { PessoasService } from '../pessoas/pessoas.service';
import { WhatsappConfigService } from '../whatsapp-config/whatsapp-config.service';
import { SmtpService } from '../smtp/smtp.service';
import {
  CrmContatoEntity,
  CrmEstagioEntity,
  CrmLeadEntity,
  CrmMensagemEntity,
} from './crm.entity';
import {
  ContatoDto,
  EnviarDto,
  EstagioDto,
  FiltroLeadsDto,
  LeadDto,
  MensagemDto,
  PerderLeadDto,
} from './dto';
import {
  type Fechamento,
  ESTAGIOS_PADRAO,
  conferirEstagiosMinimos,
  emailValido,
  indicadores,
  montarMensagem,
  numeroWhatsapp,
} from './crm-regras';

const FUSO = 'America/Sao_Paulo';
const MAX_LEADS = 500;

const escaparHtml = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

/** Hoje no horário de Brasília (AAAA-MM-DD). */
const hojeBrasilia = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());

export interface LeadDaLista {
  id: number;
  nome: string;
  tipo: string;
  celular: string | null;
  email: string | null;
  origem: string | null;
  areaInteresse: string | null;
  valorEstimado: number | null;
  responsavelId: string | null;
  responsavel: string | null;
  estagioId: number;
  fechamento: Fechamento;
  proximoContato: string | null;
  proximaAcao: string | null;
  motivoPerda: string | null;
  pessoaId: number | null;
  createdAt: string;
}

@Injectable()
export class CrmService {
  constructor(
    @InjectRepository(CrmLeadEntity)
    private readonly leads: Repository<CrmLeadEntity>,
    @InjectRepository(CrmEstagioEntity)
    private readonly estagios: Repository<CrmEstagioEntity>,
    @InjectRepository(CrmContatoEntity)
    private readonly contatos: Repository<CrmContatoEntity>,
    @InjectRepository(CrmMensagemEntity)
    private readonly mensagens: Repository<CrmMensagemEntity>,
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    private readonly pessoas: PessoasService,
    private readonly whatsapp: WhatsappConfigService,
    private readonly smtp: SmtpService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Leads ───────────────────────────────────────────────────────────────

  async listar(
    user: JwtPayload,
    filtro: FiltroLeadsDto,
  ): Promise<LeadDaLista[]> {
    const where: string[] = ['l.deleted_at IS NULL'];
    const params: unknown[] = [];
    const situacao = filtro.situacao ?? 'andamento';
    if (situacao === 'andamento') where.push('e.fechamento IS NULL');
    if (situacao === 'contratados') where.push(`e.fechamento = 'contratado'`);
    if (situacao === 'perdidos') where.push(`e.fechamento = 'perdido'`);
    const responsavel = filtro.meus ? user.sub : filtro.responsavelId;
    if (responsavel) {
      params.push(responsavel);
      where.push(`l.responsavel_id = $${params.length}`);
    }
    const busca = filtro.busca?.trim();
    if (busca) {
      params.push(`%${busca}%`);
      const texto = `$${params.length}`;
      const digitos = busca.replace(/\D/g, '');
      let porNumero = '';
      if (digitos) {
        params.push(`%${digitos}%`);
        porNumero = ` OR regexp_replace(coalesce(l.celular, '') || ' ' || coalesce(l.cpf_cnpj, ''), '[^0-9 ]', '', 'g') LIKE $${params.length}`;
      }
      where.push(
        `(l.nome ILIKE ${texto} OR l.email ILIKE ${texto}${porNumero})`,
      );
    }
    return this.dataSource.query<LeadDaLista[]>(
      `SELECT l.id, l.nome, l.tipo, l.celular, l.email, l.origem, l.area_interesse AS "areaInteresse",
              l.valor_estimado::float AS "valorEstimado", l.responsavel_id AS "responsavelId",
              u.nome AS responsavel, l.estagio_id AS "estagioId", e.fechamento,
              to_char(l.proximo_contato, 'YYYY-MM-DD') AS "proximoContato", l.proxima_acao AS "proximaAcao",
              l.motivo_perda AS "motivoPerda", l.pessoa_id AS "pessoaId", l.created_at AS "createdAt"
         FROM crm_leads l
         JOIN crm_estagios e ON e.id = l.estagio_id
         LEFT JOIN users u ON u.id = l.responsavel_id
        WHERE ${where.join(' AND ')}
        ORDER BY l.proximo_contato NULLS LAST, l.created_at DESC
        LIMIT ${MAX_LEADS}`,
      params,
    );
  }

  async indicadores() {
    const linhas = await this.dataSource.query<
      {
        criadoEm: string;
        fechamento: Fechamento;
        fechadoEm: string | null;
        proximoContato: string | null;
        convertido: boolean;
      }[]
    >(
      `SELECT to_char(l.created_at AT TIME ZONE '${FUSO}', 'YYYY-MM-DD') AS "criadoEm", e.fechamento,
              to_char(l.fechado_em AT TIME ZONE '${FUSO}', 'YYYY-MM-DD') AS "fechadoEm",
              to_char(l.proximo_contato, 'YYYY-MM-DD') AS "proximoContato",
              (l.pessoa_id IS NOT NULL) AS convertido
         FROM crm_leads l JOIN crm_estagios e ON e.id = l.estagio_id
        WHERE l.deleted_at IS NULL`,
    );
    return indicadores(linhas, hojeBrasilia());
  }

  async obter(id: number) {
    const lead = await this.lead(id);
    const [historico, responsavel] = await Promise.all([
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT c.id, c.tipo, c.texto, c.created_at AS "createdAt", u.nome AS usuario
           FROM crm_contatos c LEFT JOIN users u ON u.id = c.user_id
          WHERE c.lead_id = $1 ORDER BY c.created_at DESC, c.id DESC`,
        [id],
      ),
      lead.responsavelId
        ? this.users.findOne({
            where: { id: lead.responsavelId },
            select: { id: true, nome: true },
          })
        : null,
    ]);
    const [form] = await this.dataSource.query<{ dados: string | null }[]>(
      `SELECT dados_formulario AS dados FROM crm_leads WHERE id = $1`,
      [id],
    );
    return {
      ...lead,
      responsavel: responsavel?.nome ?? null,
      // O que a pessoa escreveu no formulário do site (guardado cifrado).
      dadosFormulario: form?.dados ? decryptSecret(form.dados) : null,
      historico,
    };
  }

  async criar(user: JwtPayload, dto: LeadDto) {
    const estagioId = dto.estagioId ?? (await this.primeiroEstagio(null)).id;
    await this.conferirLead(dto, estagioId);
    const salvo = await this.leads.save(
      this.leads.create({
        ...this.camposDoLead(dto),
        responsavelId:
          dto.responsavelId === undefined ? user.sub : dto.responsavelId,
        estagioId,
        createdBy: user.sub,
      }),
    );
    return this.obter(salvo.id);
  }

  async alterar(id: number, dto: LeadDto) {
    const lead = await this.lead(id);
    await this.conferirLead(dto, null);
    Object.assign(lead, this.camposDoLead(dto));
    if (dto.responsavelId !== undefined) lead.responsavelId = dto.responsavelId;
    await this.leads.save(lead);
    return this.obter(id);
  }

  async excluir(id: number) {
    await this.lead(id);
    await this.leads.softDelete(id);
  }

  /**
   * Arrastar no funil. Contratado e Perdido têm ação própria (converter em cliente e
   * marcar como perdido, que pede o motivo). Levar um lead encerrado de volta a um
   * estágio do funil reabre o lead.
   */
  async mover(user: JwtPayload, id: number, estagioId: number) {
    const [lead, destino] = await Promise.all([
      this.lead(id),
      this.estagio(estagioId),
    ]);
    if (!destino.ativo)
      throw new BadRequestException('Este estágio está desativado.');
    if (destino.fechamento === 'perdido')
      throw new BadRequestException(
        'Para mover para um estágio de perda, use "Marcar como perdido" e informe o motivo.',
      );
    if (destino.fechamento === 'contratado')
      throw new BadRequestException(
        'Para mover para um estágio de contratado, use "Converter em cliente".',
      );
    const reabriu = !!lead.fechadoEm;
    Object.assign(lead, {
      estagioId,
      fechadoEm: null,
      motivoPerda: null,
      observacaoPerda: null,
    });
    await this.leads.save(lead);
    if (reabriu)
      await this.anotar(user, id, `Lead reaberto em "${destino.nome}".`);
    return this.obter(id);
  }

  async perder(user: JwtPayload, id: number, dto: PerderLeadDto) {
    const lead = await this.lead(id);
    if (lead.pessoaId)
      throw new ConflictException('O lead já foi convertido em cliente.');
    const estagio = await this.primeiroEstagio('perdido');
    Object.assign(lead, {
      estagioId: estagio.id,
      motivoPerda: dto.motivo.trim(),
      observacaoPerda: dto.observacao ?? null,
      fechadoEm: new Date(),
    });
    await this.leads.save(lead);
    await this.anotar(
      user,
      id,
      `Marcado como perdido: ${lead.motivoPerda}${lead.observacaoPerda ? ` (${lead.observacaoPerda})` : ''}.`,
    );
    return this.obter(id);
  }

  async reabrir(user: JwtPayload, id: number) {
    const lead = await this.lead(id);
    if (!lead.fechadoEm)
      throw new BadRequestException('O lead já está em andamento.');
    if (lead.pessoaId)
      throw new ConflictException('O lead já foi convertido em cliente.');
    const estagio = await this.primeiroEstagio(null);
    Object.assign(lead, {
      estagioId: estagio.id,
      fechadoEm: null,
      motivoPerda: null,
      observacaoPerda: null,
    });
    await this.leads.save(lead);
    await this.anotar(user, id, `Lead reaberto em "${estagio.nome}".`);
    return this.obter(id);
  }

  /**
   * Converte em cliente: liga o lead ao cadastro de pessoas que já tiver o mesmo
   * CPF/CNPJ ou cria um cadastro novo, marcado como cliente. O lead vai para o estágio
   * de contratado.
   */
  async converter(user: JwtPayload, id: number) {
    const lead = await this.lead(id);
    if (lead.pessoaId)
      throw new ConflictException('O lead já foi convertido em cliente.');
    const estagio = await this.primeiroEstagio('contratado');
    const existente = await this.pessoas.buscarPorDocumento(lead.cpfCnpj);
    const pessoa =
      existente ??
      (await this.pessoas.create(
        user,
        {
          tipo: lead.tipo,
          nome: lead.nome,
          razaoSocial: lead.tipo === 'pj' ? lead.nome : undefined,
          cpfCnpj: lead.cpfCnpj ?? undefined,
          celular: lead.celular ?? undefined,
          email: lead.email ?? undefined,
          tipoCliente: true,
        },
        { provisionar: false },
      ));
    Object.assign(lead, {
      pessoaId: pessoa.id,
      estagioId: estagio.id,
      fechadoEm: new Date(),
      motivoPerda: null,
      observacaoPerda: null,
    });
    await this.leads.save(lead);
    await this.anotar(
      user,
      id,
      existente
        ? `Convertido em cliente: ligado ao cadastro já existente de ${pessoa.nome}.`
        : `Convertido em cliente: cadastro de ${pessoa.nome} criado.`,
    );
    return {
      lead: await this.obter(id),
      pessoa: { id: pessoa.id, nome: pessoa.nome },
      jaExistia: !!existente,
    };
  }

  async registrarContato(user: JwtPayload, id: number, dto: ContatoDto) {
    await this.lead(id);
    return this.contatos.save(
      this.contatos.create({
        leadId: id,
        tipo: dto.tipo,
        texto: dto.texto.trim(),
        userId: user.sub,
      }),
    );
  }

  // ─── Envio por WhatsApp ou e-mail ────────────────────────────────────────

  async enviar(user: JwtPayload, dto: EnviarDto) {
    const lista = await this.leads.find({
      where: dto.leadIds?.length
        ? { id: In(dto.leadIds) }
        : { estagioId: dto.estagioId! },
      order: { nome: 'ASC' },
      take: 200,
    });
    if (!lista.length)
      throw new BadRequestException('Nenhum lead para enviar.');
    if (dto.canal === 'email' && !dto.assunto?.trim())
      throw new BadRequestException('Informe o assunto do e-mail.');

    const responsaveis = await this.users.find({
      where: {
        id: In([
          ...new Set(
            lista.map((l) => l.responsavelId).filter((v): v is string => !!v),
          ),
        ]),
      },
      select: { id: true, nome: true },
    });
    const remetente = await this.users.findOne({
      where: { id: user.sub },
      select: { id: true, nome: true, email: true },
    });

    const enviados: { id: number; nome: string }[] = [];
    const falhas: { id: number; nome: string; motivo: string }[] = [];
    for (const lead of lista) {
      const texto = montarMensagem(dto.texto, {
        nome: lead.nome,
        responsavel:
          responsaveis.find((r) => r.id === lead.responsavelId)?.nome ??
          remetente?.nome,
      });
      const completo = dto.assinatura?.trim()
        ? `${texto}\n\n${dto.assinatura.trim()}`
        : texto;
      try {
        if (dto.canal === 'whatsapp') {
          const numero = numeroWhatsapp(lead.celular);
          if (!numero) throw new BadRequestException('sem celular válido');
          await this.whatsapp.test(user, numero, completo);
        } else {
          if (!emailValido(lead.email))
            throw new BadRequestException('sem e-mail válido');
          await this.smtp.enviar(user, {
            para: lead.email!.trim(),
            assunto: dto.assunto!.trim(),
            html: `<div style="font-family: Arial, sans-serif; white-space: pre-wrap;">${escaparHtml(completo)}</div>`,
            nomeRemetente: remetente?.nome,
            responderPara: remetente?.email || undefined,
          });
        }
        await this.contatos.save(
          this.contatos.create({
            leadId: lead.id,
            tipo: dto.canal,
            texto:
              dto.canal === 'email'
                ? `Assunto: ${dto.assunto!.trim()}\n${texto}`
                : texto,
            userId: user.sub,
          }),
        );
        enviados.push({ id: lead.id, nome: lead.nome });
      } catch (err) {
        const motivo =
          err instanceof BadRequestException ? err.message : 'falha no envio';
        falhas.push({ id: lead.id, nome: lead.nome, motivo });
      }
    }
    return { enviados, falhas };
  }

  // ─── Estágios ────────────────────────────────────────────────────────────

  async listarEstagios() {
    await this.garantirEstagios();
    const [lista, uso] = await Promise.all([
      this.estagios.find({ order: { ordem: 'ASC', id: 'ASC' } }),
      this.dataSource.query<{ estagioId: number; leads: number }[]>(
        `SELECT estagio_id AS "estagioId", count(*)::int AS leads FROM crm_leads
          WHERE deleted_at IS NULL GROUP BY estagio_id`,
      ),
    ]);
    return lista.map((e) => ({
      ...e,
      leads: uso.find((u) => u.estagioId === e.id)?.leads ?? 0,
    }));
  }

  async gravarEstagio(id: number | null, dto: EstagioDto) {
    await this.garantirEstagios();
    const nome = dto.nome.trim();
    if (
      await this.estagios.exists({
        where: { nome, ...(id ? { id: Not(id) } : {}) },
      })
    )
      throw new ConflictException('Já existe um estágio com este nome.');
    const atual = id
      ? await this.estagio(id)
      : this.estagios.create({ ordem: await this.proximaOrdem() });
    const fechamento = dto.fechamento ?? null;
    // Mudar como o estágio encerra o lead deixaria os leads dele na situação errada.
    if (
      id &&
      atual.fechamento !== fechamento &&
      (await this.leads.count({ where: { estagioId: id } })) > 0
    )
      throw new ConflictException(
        'O estágio tem leads: mova os leads antes de mudar se ele encerra como contratado ou perdido.',
      );
    Object.assign(atual, { nome, cor: dto.cor, ativo: dto.ativo, fechamento });
    const outros = (await this.estagios.find()).filter(
      (e) => e.id !== atual.id,
    );
    conferirEstagiosMinimos([...outros, atual]);
    return this.estagios.save(atual);
  }

  async excluirEstagio(id: number) {
    const estagio = await this.estagio(id);
    const emUso = await this.leads.count({
      where: { estagioId: id },
      withDeleted: true,
    });
    if (emUso > 0)
      throw new ConflictException(
        `O estágio tem ${emUso} lead${emUso > 1 ? 's' : ''}. Mova os leads ou desative o estágio.`,
      );
    conferirEstagiosMinimos(
      (await this.estagios.find()).filter((e) => e.id !== estagio.id),
    );
    await this.estagios.delete(estagio.id);
  }

  /** O gestor arrasta os estágios; a lista chega na ordem nova. */
  async reordenarEstagios(ids: number[]) {
    await this.dataSource.transaction(async (m) => {
      for (const [i, id] of ids.entries()) {
        await m.update(CrmEstagioEntity, { id }, { ordem: i + 1 });
      }
    });
    return this.listarEstagios();
  }

  // ─── Mensagens padrão ────────────────────────────────────────────────────

  listarMensagens() {
    return this.mensagens.find({ order: { titulo: 'ASC' } });
  }

  async gravarMensagem(id: number | null, dto: MensagemDto) {
    const titulo = dto.titulo.trim();
    if (
      await this.mensagens.exists({
        where: { titulo, ...(id ? { id: Not(id) } : {}) },
      })
    )
      throw new ConflictException('Já existe uma mensagem com este título.');
    const atual = id
      ? await this.mensagens.findOne({ where: { id } })
      : this.mensagens.create();
    if (!atual) throw new NotFoundException('Mensagem não encontrada');
    Object.assign(atual, {
      titulo,
      texto: dto.texto.trim(),
      assinatura: dto.assinatura ?? null,
    });
    return this.mensagens.save(atual);
  }

  async excluirMensagem(id: number) {
    const r = await this.mensagens.delete(id);
    if (!r.affected) throw new NotFoundException('Mensagem não encontrada');
  }

  // ─── Apoio ───────────────────────────────────────────────────────────────

  private camposDoLead(dto: LeadDto): Partial<CrmLeadEntity> {
    return {
      nome: dto.nome.trim(),
      tipo: dto.tipo,
      cpfCnpj: dto.cpfCnpj ?? null,
      celular: dto.celular ?? null,
      email: dto.email ?? null,
      origem: dto.origem ?? null,
      indicadoPor: dto.indicadoPor ?? null,
      areaInteresse: dto.areaInteresse ?? null,
      necessidade: dto.necessidade ?? null,
      valorEstimado: dto.valorEstimado ?? null,
      proximoContato: dto.proximoContato || null,
      proximaAcao: dto.proximaAcao ?? null,
    };
  }

  private async conferirLead(dto: LeadDto, estagioId: number | null) {
    if (dto.email && !emailValido(dto.email))
      throw new BadRequestException('E-mail inválido.');
    if (
      dto.responsavelId &&
      !(await this.users.exists({ where: { id: dto.responsavelId } }))
    )
      throw new BadRequestException('Responsável não encontrado.');
    if (estagioId !== null) {
      const e = await this.estagio(estagioId);
      if (!e.ativo || e.fechamento)
        throw new BadRequestException(
          'O lead novo entra num estágio ativo do funil (não de contratado ou perdido).',
        );
    }
  }

  /**
   * O banco de um cliente novo nasce sem estágios: na primeira vez que o CRM é usado,
   * cria os estágios padrão. Se dois pedidos chegarem juntos, o nome único segura.
   */
  private async garantirEstagios() {
    if (await this.estagios.exists({})) return;
    for (const [i, e] of ESTAGIOS_PADRAO.entries()) {
      await this.estagios
        .createQueryBuilder()
        .insert()
        .values({ ...e, ordem: i + 1 })
        .orIgnore()
        .execute();
    }
  }

  /** Primeira coluna do funil: onde entram os leads que chegam sozinhos. */
  primeiroEstagioDoFunil() {
    return this.primeiroEstagio(null);
  }

  /** Primeiro estágio ativo do tipo pedido (null = do funil, sem encerrar). */
  private async primeiroEstagio(fechamento: Fechamento) {
    await this.garantirEstagios();
    const e = await this.estagios.findOne({
      where: {
        ativo: true,
        fechamento: fechamento === null ? IsNull() : fechamento,
      },
      order: { ordem: 'ASC', id: 'ASC' },
    });
    if (!e) {
      const qual =
        fechamento === 'contratado'
          ? 'de contratado'
          : fechamento === 'perdido'
            ? 'de perdido'
            : 'do funil';
      throw new BadRequestException(
        `Não há estágio ativo ${qual}. Ajuste os estágios do CRM.`,
      );
    }
    return e;
  }

  private async proximaOrdem() {
    const r = await this.estagios.maximum('ordem');
    return (r ?? 0) + 1;
  }

  private async anotar(user: JwtPayload, leadId: number, texto: string) {
    await this.contatos.save(
      this.contatos.create({
        leadId,
        tipo: 'anotacao',
        texto,
        userId: user.sub,
      }),
    );
  }

  private async lead(id: number) {
    const l = await this.leads.findOne({ where: { id } });
    if (!l) throw new NotFoundException('Lead não encontrado');
    return l;
  }

  private async estagio(id: number) {
    const e = await this.estagios.findOne({ where: { id } });
    if (!e) throw new NotFoundException('Estágio não encontrado');
    return e;
  }
}
