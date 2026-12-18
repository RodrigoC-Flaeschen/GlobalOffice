/*
 * HonorariosService — contratos de honorários: cadastro, situação (ativo, encerrado,
 * suspenso, cancelado), documento do contrato e as parcelas.
 *
 * As parcelas ficam no Financeiro, numa receita do contrato (fin_receitas), mesmo
 * para cliente sem o módulo Financeiro (só para registro). A tabela
 * jur_honorarios_parcelas liga cada parcela da receita ao contrato, com o tipo e a
 * referência que impede gerar a mesma parcela duas vezes. "Gerar parcelas" só
 * acrescenta o que falta; a parcela de êxito também nasce sozinha quando o processo
 * recebe o valor da liquidação. Boletos só com o Financeiro contratado.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { existsSync, unlinkSync } from 'fs';
import { Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { tenantIdOf } from 'src/common/tenant/tenant-scope';
import { resolveUploadedPath } from 'src/common/upload/uploads';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { FinanceiroService } from 'src/modules/financeiro/financeiro.service';
import { TenantModulesService } from 'src/modules/tenant-modules/tenant-modules.service';
import { consultar } from '../consultar';
import {
  conferirExistem,
  hojeEmBrasilia,
  itemDaTabela,
} from '../financeiro/conferir';
import { situacaoParcelamento } from '../financeiro/regras';
import {
  ContratoHonorariosEntity,
  ParcelaHonorariosEntity,
} from './honorarios.entity';
import {
  NOMES_TIPO_PARCELA,
  ParcelaHonorariosPlanejada,
  TipoParcelaHonorarios,
  parcelasDoContrato,
  parcelasQueFaltam,
} from './regras';
import {
  ContratoHonorariosDto,
  EditarParcelaHonorariosDto,
  ListarContratosDto,
  ListarParcelasHonorariosDto,
  StatusContrato,
  UpdateContratoHonorariosDto,
} from './dto/honorarios.dto';
import { PagamentoParcelaDto } from '../financeiro/dto/financeiro-processo.dto';

export const PASTA_CONTRATOS = 'honorarios';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string) => iso.split('-').reverse().join('/');
const ITEM_PADRAO = 'Honorários advocatícios';

type Campos = ContratoHonorariosDto;

export interface LinhaContrato {
  id: number;
  numero: string;
  dataContrato: string;
  status: StatusContrato;
  processoId: number | null;
  pasta: string | null;
  processoNumero: string | null;
  clienteId: number;
  cliente: string;
  tipoContratoId: number | null;
  tipoContrato: string | null;
  valor: number;
  parcelamento: string;
  temDocumento: boolean;
}

export interface LinhaParcela {
  id: number;
  contratoId: number;
  numero: string;
  dataContrato: string;
  statusContrato: StatusContrato;
  valorContrato: number;
  processoId: number | null;
  pasta: string | null;
  processoNumero: string | null;
  cliente: string;
  tipoContrato: string | null;
  tipo: TipoParcelaHonorarios;
  numeroParcela: number;
  vencimento: string;
  valor: number;
  dataRecebimento: string | null;
  valorRecebido: number | null;
  paga: boolean;
  atrasada: boolean;
  temBoleto: boolean;
}

/** Soma das parcelas geradas; sem parcelas, a entrada + as parcelas fixas. */
const SQL_VALOR = `
  COALESCE(
    (SELECT sum(r.valor) FROM jur_honorarios_parcelas x
       JOIN fin_receitas_parcelas r ON r.id = x.receita_parcela_id AND r.deleted_at IS NULL
      WHERE x.contrato_id = c.id),
    COALESCE(c.entrada_valor, 0) + COALESCE(c.fixo_qtd * c.fixo_valor, 0))::float`;

/** Situação das parcelas (mesma regra de situacaoParcelamento). */
const SQL_PARCELAMENTO = `
  (SELECT CASE
            WHEN count(*) = 0 THEN 'Sem parcelas'
            WHEN count(*) FILTER (WHERE r.status <> 'quitado') = 0 THEN 'Quitado'
            WHEN count(*) FILTER (WHERE r.status <> 'quitado'
                 AND r.vencimento < (now() AT TIME ZONE 'America/Sao_Paulo')::date) > 0
              THEN 'Em atraso'
            ELSE 'Em aberto'
          END
     FROM jur_honorarios_parcelas x
     JOIN fin_receitas_parcelas r ON r.id = x.receita_parcela_id AND r.deleted_at IS NULL
    WHERE x.contrato_id = c.id)`;

const SQL_CLIENTE_PROCESSO = `
  LEFT JOIN jur_processos p ON p.id = c.processo_id
  JOIN pessoas pe ON pe.id = c.cliente_id
  LEFT JOIN tabelas_itens ti ON ti.id = c.tipo_contrato_id`;

@Injectable()
export class HonorariosService {
  private readonly logger = new Logger(HonorariosService.name);

  constructor(
    @InjectRepository(ContratoHonorariosEntity)
    private readonly repo: Repository<ContratoHonorariosEntity>,
    @InjectRepository(ParcelaHonorariosEntity)
    private readonly parcelasRepo: Repository<ParcelaHonorariosEntity>,
    private readonly financeiro: FinanceiroService,
    private readonly modulos: TenantModulesService,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  // ─── Listas da janela ───────────────────────────────────────────────────────

  async opcoes(user: JwtPayload) {
    const lista = (sql: string) =>
      consultar<{ id: number; descricao: string }>(this.m, sql);
    const [tiposContrato, servicos, escritorios, modelosBoleto, financeiro] =
      await Promise.all([
        lista(`SELECT id, descricao FROM tabelas_itens
                WHERE tipo = 'tipos-contrato' AND ativo AND deleted_at IS NULL
                ORDER BY descricao`),
        lista(`SELECT id, descricao FROM servicos ORDER BY descricao`),
        lista(`SELECT id, escritorio AS descricao FROM escritorios
                WHERE deleted_at IS NULL ORDER BY escritorio`),
        lista(`SELECT id, concat_ws(' - ', nullif(modelo, ''), nullif(banco, '')) AS descricao
                 FROM fin_config_boletos WHERE deleted_at IS NULL ORDER BY id`),
        this.temFinanceiro(user),
      ]);
    return { tiposContrato, servicos, escritorios, modelosBoleto, financeiro };
  }

  private async temFinanceiro(user: JwtPayload): Promise<boolean> {
    return (
      !!user.isMasterTenant ||
      this.modulos.tenantHasModule(tenantIdOf(user), 'financeiro')
    );
  }

  // ─── Contratos ──────────────────────────────────────────────────────────────

  private readonly select = `
    SELECT c.id, c.numero, to_char(c.data_contrato, 'YYYY-MM-DD') AS "dataContrato",
           c.status, c.processo_id AS "processoId", p.pasta, p.numero AS "processoNumero",
           c.cliente_id AS "clienteId", pe.nome AS cliente,
           c.tipo_contrato_id AS "tipoContratoId", ti.descricao AS "tipoContrato",
           ${SQL_VALOR} AS valor,
           ${SQL_PARCELAMENTO} AS parcelamento,
           (c.documento_path IS NOT NULL) AS "temDocumento"
      FROM jur_contratos_honorarios c ${SQL_CLIENTE_PROCESSO}
     WHERE c.deleted_at IS NULL`;

  async listar(f: ListarContratosDto) {
    const { page = 1, limit = 20 } = f;
    const where: string[] = [];
    const params: unknown[] = [];
    const filtro = (sql: string, valor: unknown) => {
      if (valor === undefined || valor === null || valor === '') return;
      params.push(valor);
      where.push(sql.replace('?', `$${params.length}`));
    };
    filtro('c.status = ?', f.status);
    filtro('c.tipo_contrato_id = ?', f.tipoContratoId);
    filtro('c.cliente_id = ?', f.clienteId);
    filtro('c.processo_id = ?', f.processoId);
    const busca = f.busca?.trim();
    if (busca) {
      params.push(like(busca));
      const n = `$${params.length}`;
      where.push(
        `(c.numero ILIKE ${n} OR pe.nome ILIKE ${n} OR p.pasta ILIKE ${n} OR p.numero ILIKE ${n} OR c.objeto ILIKE ${n})`,
      );
    }
    const base = `${this.select}${where.map((w) => ` AND ${w}`).join('')}`;
    const colunas: Record<NonNullable<ListarContratosDto['ordem']>, string> = {
      numero: 'c.numero',
      dataContrato: 'c.data_contrato',
      processo: 'p.pasta',
      cliente: 'pe.nome',
      valor: 'valor',
      status: 'c.status',
      tipoContrato: 'ti.descricao',
      id: 'c.id',
    };
    const ordem = colunas[f.ordem ?? 'dataContrato'];
    const direcao = f.direcao === 'asc' ? 'ASC' : 'DESC';
    const [{ total }] = await consultar<{ total: number }>(
      this.m,
      `SELECT count(*)::int AS total FROM (${base}) t`,
      params,
    );
    const data = await consultar<LinhaContrato>(
      this.m,
      `${base} ORDER BY ${ordem} ${direcao} NULLS LAST, c.id DESC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private async carregar(id: number): Promise<ContratoHonorariosEntity> {
    const c = await this.repo.findOne({ where: { id } });
    if (!c) throw new NotFoundException('Contrato não encontrado');
    return c;
  }

  /** Valor da liquidação, valor da causa e trânsito em julgado do processo. */
  private async processo(processoId: number | null) {
    if (!processoId) return null;
    const [p] = await consultar<{
      valorLiquidacao: number | null;
      valorCausa: number | null;
      transitoJulgado: string | null;
    }>(
      this.m,
      `SELECT valor_liquidacao::float AS "valorLiquidacao",
              valor_causa::float AS "valorCausa",
              to_char(data_transito_julgado, 'YYYY-MM-DD') AS "transitoJulgado"
         FROM jur_processos WHERE id = $1 AND deleted_at IS NULL`,
      [processoId],
    );
    return p ?? null;
  }

  async buscar(id: number) {
    const c = await this.carregar(id);
    const [linha] = await consultar<LinhaContrato>(
      this.m,
      `${this.select} AND c.id = $1`,
      [id],
    );
    if (!linha) throw new NotFoundException('Contrato não encontrado');
    const parcelas = await this.parcelasDoContrato(id);
    return {
      ...linha,
      escritorioId: c.escritorioId,
      servicoId: c.servicoId,
      objeto: c.objeto,
      observacoes: c.observacoes,
      exitoPercentual: c.exitoPercentual,
      exitoPrevisao: c.exitoPrevisao,
      entradaValor: c.entradaValor,
      entradaVencimento: c.entradaVencimento,
      fixoQtd: c.fixoQtd,
      fixoValor: c.fixoValor,
      fixoPrimeiroVencimento: c.fixoPrimeiroVencimento,
      recorrenteDia: c.recorrenteDia,
      recorrenteValor: c.recorrenteValor,
      recorrenteDe: c.recorrenteDe,
      recorrenteAte: c.recorrenteAte,
      modeloBoletoId: c.modeloBoletoId,
      enviaEmail: c.enviaEmail,
      documentoNome: c.documentoNome,
      processo: await this.processo(c.processoId),
      parcelas,
      situacaoParcelas: situacaoParcelamento(parcelas, hojeEmBrasilia()),
    };
  }

  async criar(dto: ContratoHonorariosDto, user: JwtPayload) {
    const dados = stripProtectedFields(dto) as Campos;
    await this.conferir(dados);
    // Sem número informado, o contrato recebe o próprio id (00042).
    const numero = dados.numero?.trim();
    let id = 0;
    await this.gravar(async () => {
      const r = await this.repo.insert({
        ...this.colunas(dados),
        numero: numero || `novo-${randomUUID().slice(0, 20)}`,
        createdBy: user.sub,
      });
      id = (r.identifiers[0] as { id: number }).id;
    });
    if (!numero)
      await this.gravar(() =>
        this.repo.update({ id }, { numero: String(id).padStart(5, '0') }),
      );
    return this.buscar(id);
  }

  async atualizar(id: number, dto: UpdateContratoHonorariosDto) {
    const atual = await this.carregar(id);
    const completo = { ...atual, ...stripProtectedFields(dto) } as Campos;
    await this.conferir(completo);
    await this.gravar(() =>
      this.repo.update(
        { id },
        {
          ...this.colunas(completo),
          numero: completo.numero?.trim() || atual.numero,
        },
      ),
    );
    return this.buscar(id);
  }

  /** Número repetido vira mensagem clara. */
  private async gravar(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      if ((e as { code?: string }).code === '23505')
        throw new ConflictException('Já existe um contrato com este número.');
      throw e;
    }
  }

  async mudarStatus(id: number, status: StatusContrato) {
    await this.carregar(id);
    await this.repo.update({ id }, { status });
    return this.buscar(id);
  }

  /** Exclui o contrato, a receita e os boletos. Com parcela paga, recusa. */
  async remover(id: number): Promise<void> {
    const c = await this.carregar(id);
    const parcelas = await this.parcelasDoContrato(id);
    if (parcelas.some((p) => p.paga))
      throw new ConflictException(
        'Este contrato tem parcelas pagas. Estorne os pagamentos antes de excluir.',
      );
    const vinculos = await this.parcelasRepo.find({
      where: { contratoId: id },
    });
    for (const v of vinculos)
      if (v.boletoId)
        await this.financeiro.removeBoleto(v.boletoId).catch(() => undefined);
    if (c.receitaId)
      await this.financeiro.removeReceita(c.receitaId).catch((e) => {
        if (!(e instanceof NotFoundException)) throw e;
      });
    this.apagarArquivo(c.documentoPath);
    await this.repo.softDelete({ id });
  }

  private colunas(d: Campos) {
    return {
      dataContrato: d.dataContrato,
      escritorioId: d.escritorioId ?? null,
      processoId: d.processoId ?? null,
      clienteId: d.clienteId,
      tipoContratoId: d.tipoContratoId ?? null,
      servicoId: d.servicoId ?? null,
      objeto: d.objeto ?? null,
      observacoes: d.observacoes ?? null,
      exitoPercentual: d.exitoPercentual ?? null,
      exitoPrevisao: d.exitoPrevisao ?? null,
      entradaValor: d.entradaValor ?? null,
      entradaVencimento: d.entradaVencimento ?? null,
      fixoQtd: d.fixoQtd ?? null,
      fixoValor: d.fixoValor ?? null,
      fixoPrimeiroVencimento: d.fixoPrimeiroVencimento ?? null,
      recorrenteDia: d.recorrenteDia ?? null,
      recorrenteValor: d.recorrenteValor ?? null,
      recorrenteDe: d.recorrenteDe ?? null,
      recorrenteAte: d.recorrenteAte ?? null,
      modeloBoletoId: d.modeloBoletoId ?? null,
      enviaEmail: d.enviaEmail ?? false,
    };
  }

  private async conferir(d: Campos) {
    if (d.entradaValor && !d.entradaVencimento)
      throw new BadRequestException('Informe o vencimento da entrada.');
    if (d.fixoQtd && (!d.fixoValor || !d.fixoPrimeiroVencimento))
      throw new BadRequestException(
        'Na cobrança fixa, informe o valor e o 1º vencimento das parcelas.',
      );
    if (d.recorrenteValor && (!d.recorrenteDia || !d.recorrenteDe))
      throw new BadRequestException(
        'Na cobrança recorrente, informe o dia de vencimento e o início da vigência.',
      );
    if (d.recorrenteDe && d.recorrenteAte && d.recorrenteAte < d.recorrenteDe)
      throw new BadRequestException(
        'O fim da vigência não pode ser antes do início.',
      );
    await conferirExistem(this.m, [
      [
        'SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
        d.clienteId,
        'Cliente não encontrado.',
      ],
      [
        'SELECT 1 FROM jur_processos WHERE id = $1 AND deleted_at IS NULL',
        d.processoId,
        'Processo não encontrado.',
      ],
      [
        itemDaTabela('tipos-contrato'),
        d.tipoContratoId,
        'Tipo de contrato inválido.',
      ],
      [
        'SELECT 1 FROM servicos WHERE id = $1',
        d.servicoId,
        'Item de venda inválido.',
      ],
      [
        'SELECT 1 FROM escritorios WHERE id = $1 AND deleted_at IS NULL',
        d.escritorioId,
        'Escritório inválido.',
      ],
      [
        'SELECT 1 FROM fin_config_boletos WHERE id = $1 AND deleted_at IS NULL',
        d.modeloBoletoId,
        'Modelo de boleto inválido.',
      ],
    ]);
  }

  // ─── Geração das parcelas ───────────────────────────────────────────────────

  private exigirAtivo(c: ContratoHonorariosEntity) {
    if (c.status !== 'ativo')
      throw new ConflictException(
        'Só contratos ativos geram parcelas e boletos. Reative o contrato primeiro.',
      );
  }

  /** Acrescenta as parcelas que faltam. Devolve quantas foram criadas. */
  async gerarParcelas(id: number) {
    const c = await this.carregar(id);
    this.exigirAtivo(c);
    const criadas = await this.gerar(c);
    return { criadas, contrato: await this.buscar(id) };
  }

  /**
   * Gera a parcela de êxito dos contratos ativos do processo que ainda não a têm.
   * Chamado quando o processo recebe o valor da liquidação.
   */
  async gerarExitoDoProcesso(processoId: number): Promise<number> {
    const contratos = await consultar<{ id: number }>(
      this.m,
      `SELECT c.id FROM jur_contratos_honorarios c
        WHERE c.processo_id = $1 AND c.status = 'ativo' AND c.deleted_at IS NULL
          AND c.exito_percentual > 0
          AND NOT EXISTS (SELECT 1 FROM jur_honorarios_parcelas x
                           WHERE x.contrato_id = c.id AND x.referencia = 'exito')`,
      [processoId],
    );
    let criadas = 0;
    for (const { id } of contratos)
      criadas += await this.gerar(await this.carregar(id), ['exito']);
    return criadas;
  }

  private async gerar(
    c: ContratoHonorariosEntity,
    soTipos?: TipoParcelaHonorarios[],
  ): Promise<number> {
    const processo = await this.processo(c.processoId);
    const geradas = await this.parcelasRepo.find({
      where: { contratoId: c.id },
      select: { referencia: true },
    });
    const faltam = parcelasQueFaltam(
      parcelasDoContrato(
        c,
        processo?.valorLiquidacao ?? null,
        hojeEmBrasilia(),
      ),
      geradas.map((g) => g.referencia),
    ).filter((p) => !soTipos || soTipos.includes(p.tipo));
    if (!faltam.length) return 0;

    const receitaId = c.receitaId ?? (await this.criarReceita(c));
    const salvas = await this.financeiro.addParcelasReceita(
      receitaId,
      faltam.map((p) => ({
        valor: p.valor,
        vencimento: p.vencimento,
        documento: this.documentoDaParcela(c, p).slice(0, 100),
      })),
    );
    await this.parcelasRepo.insert(
      faltam.map((p, i) => ({
        contratoId: c.id,
        referencia: p.referencia,
        tipo: p.tipo,
        receitaParcelaId: salvas[i].id,
      })),
    );
    await this.acertarItem(c, receitaId);
    return faltam.length;
  }

  private documentoDaParcela(
    c: ContratoHonorariosEntity,
    p: ParcelaHonorariosPlanejada,
  ) {
    return `Honorários ${c.numero} - ${NOMES_TIPO_PARCELA[p.tipo]}`;
  }

  private async criarReceita(c: ContratoHonorariosEntity): Promise<number> {
    const receita = await this.financeiro.createReceita({
      data: c.dataContrato,
      clienteId: c.clienteId,
      escritorioId: c.escritorioId,
      observacoes: `Contrato de honorários nº ${c.numero}`,
      totalLiquido: 0,
    });
    await this.repo.update({ id: c.id }, { receitaId: receita.id });
    c.receitaId = receita.id;
    return receita.id;
  }

  /** Mantém o item da receita com o total das parcelas. */
  private async acertarItem(c: ContratoHonorariosEntity, receitaId: number) {
    const parcelas = await this.financeiro.findParcelasReceita(receitaId);
    const total =
      Math.round(parcelas.reduce((s, p) => s + Number(p.valor), 0) * 100) / 100;
    const [servico] = c.servicoId
      ? await consultar<{ descricao: string }>(
          this.m,
          'SELECT descricao FROM servicos WHERE id = $1',
          [c.servicoId],
        )
      : [];
    const item = {
      descricao: servico?.descricao ?? ITEM_PADRAO,
      complemento: `Contrato de honorários nº ${c.numero}`,
      qtd: 1,
      valorUnitario: total,
    };
    const [atual] = await this.financeiro.findItensReceita(receitaId);
    if (atual) await this.financeiro.updateItemReceita(atual.id, item);
    else await this.financeiro.createItemReceita(receitaId, item);
  }

  // ─── Parcelas ───────────────────────────────────────────────────────────────

  private readonly selectParcelas = `
    SELECT r.id, c.id AS "contratoId", c.numero,
           to_char(c.data_contrato, 'YYYY-MM-DD') AS "dataContrato",
           c.status AS "statusContrato", ${SQL_VALOR} AS "valorContrato",
           c.processo_id AS "processoId", p.pasta, p.numero AS "processoNumero",
           pe.nome AS cliente, ti.descricao AS "tipoContrato",
           hp.tipo, r.numero_parcela AS "numeroParcela",
           to_char(r.vencimento, 'YYYY-MM-DD') AS vencimento, r.valor::float AS valor,
           to_char(r.data_recebimento, 'YYYY-MM-DD') AS "dataRecebimento",
           r.valor_recebido::float AS "valorRecebido",
           (r.status = 'quitado') AS paga,
           (r.status <> 'quitado' AND r.vencimento < $1::date) AS atrasada,
           (hp.boleto_id IS NOT NULL) AS "temBoleto"
      FROM jur_honorarios_parcelas hp
      JOIN fin_receitas_parcelas r ON r.id = hp.receita_parcela_id AND r.deleted_at IS NULL
      JOIN jur_contratos_honorarios c ON c.id = hp.contrato_id AND c.deleted_at IS NULL
      ${SQL_CLIENTE_PROCESSO}
     WHERE true`;

  private parcelasDoContrato(contratoId: number) {
    return consultar<LinhaParcela>(
      this.m,
      `${this.selectParcelas} AND c.id = $2 ORDER BY r.vencimento, r.numero_parcela`,
      [hojeEmBrasilia(), contratoId],
    );
  }

  async listarParcelas(f: ListarParcelasHonorariosDto) {
    const { page = 1, limit = 20 } = f;
    const where: string[] = [];
    const params: unknown[] = [hojeEmBrasilia()];
    const filtro = (sql: string, valor: unknown) => {
      if (valor === undefined || valor === null || valor === '') return;
      params.push(valor);
      where.push(sql.replace('?', `$${params.length}`));
    };
    filtro('c.cliente_id = ?', f.clienteId);
    filtro('c.processo_id = ?', f.processoId);
    filtro('c.id = ?', f.contratoId);
    filtro('c.tipo_contrato_id = ?', f.tipoContratoId);
    filtro('hp.tipo = ?', f.tipo);
    filtro('c.data_contrato >= ?', f.contratoDe);
    filtro('c.data_contrato <= ?', f.contratoAte);
    filtro('r.vencimento >= ?', f.vencimentoDe);
    filtro('r.vencimento <= ?', f.vencimentoAte);
    filtro('c.status = ?', f.statusContrato);
    if (f.situacao === 'quitadas') where.push(`r.status = 'quitado'`);
    if (f.situacao === 'atrasadas')
      where.push(`r.status <> 'quitado' AND r.vencimento < $1::date`);
    if (f.situacao === 'em-dia')
      where.push(`r.status <> 'quitado' AND r.vencimento >= $1::date`);
    const base = `${this.selectParcelas}${where.map((w) => ` AND ${w}`).join('')}`;
    const colunas: Record<
      NonNullable<ListarParcelasHonorariosDto['ordem']>,
      string
    > = {
      numero: 'c.numero',
      cliente: 'pe.nome',
      processo: 'p.pasta',
      vencimento: 'r.vencimento',
      valor: 'r.valor',
      tipo: 'hp.tipo',
      dataRecebimento: 'r.data_recebimento',
      id: 'r.id',
    };
    const ordem = colunas[f.ordem ?? 'vencimento'];
    const direcao = f.direcao === 'desc' ? 'DESC' : 'ASC';
    const [{ total, soma, recebido }] = await consultar<{
      total: number;
      soma: number;
      recebido: number;
    }>(
      this.m,
      `SELECT count(*)::int AS total, COALESCE(sum(valor), 0)::float AS soma,
              COALESCE(sum("valorRecebido"), 0)::float AS recebido
         FROM (${base}) t`,
      params,
    );
    const data = await consultar<LinhaParcela>(
      this.m,
      `${base} ORDER BY ${ordem} ${direcao} NULLS LAST, r.id
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      totais: { valor: soma, recebido },
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Parcela de contrato de honorários (pela parcela da receita). */
  private async parcela(parcelaId: number) {
    const [p] = await consultar<LinhaParcela>(
      this.m,
      `${this.selectParcelas} AND r.id = $2`,
      [hojeEmBrasilia(), parcelaId],
    );
    const vinculo = p
      ? await this.parcelasRepo.findOne({
          where: { receitaParcelaId: parcelaId },
        })
      : null;
    if (!p || !vinculo) throw new NotFoundException('Parcela não encontrada');
    return { p, vinculo };
  }

  async editarParcela(parcelaId: number, dto: EditarParcelaHonorariosDto) {
    const { p, vinculo } = await this.parcela(parcelaId);
    if (p.paga)
      throw new ConflictException(
        'Esta parcela já foi paga. Estorne o pagamento antes de editar.',
      );
    await this.financeiro.updateParcelaReceita(parcelaId, {
      vencimento: dto.vencimento,
      valor: dto.valor,
    });
    if (vinculo.boletoId)
      await this.financeiro.sincronizarBoleto(vinculo.boletoId, {
        vencimento: dto.vencimento,
        valor: dto.valor,
      });
    const c = await this.carregar(p.contratoId);
    await this.acertarItem(c, c.receitaId!);
    return (await this.parcela(parcelaId)).p;
  }

  async removerParcela(parcelaId: number): Promise<void> {
    const { p, vinculo } = await this.parcela(parcelaId);
    if (p.paga)
      throw new ConflictException(
        'Esta parcela já foi paga. Estorne o pagamento antes de excluir.',
      );
    if (vinculo.boletoId)
      await this.financeiro
        .removeBoleto(vinculo.boletoId)
        .catch(() => undefined);
    await this.financeiro.removeParcelaReceita(parcelaId);
    // O vínculo fica: gerar de novo não recria a parcela excluída.
    await this.parcelasRepo.update({ id: vinculo.id }, { boletoId: null });
    const c = await this.carregar(p.contratoId);
    await this.acertarItem(c, c.receitaId!);
  }

  async pagar(parcelaId: number, dto: PagamentoParcelaDto) {
    const { p } = await this.parcela(parcelaId);
    if (p.paga) throw new ConflictException('Esta parcela já está paga.');
    await this.financeiro.quitarParcelaReceita(parcelaId, {
      dataRecebimento: dto.dataRecebimento,
      valorRecebido: dto.valorRecebido,
    });
    return (await this.parcela(parcelaId)).p;
  }

  async estornar(parcelaId: number) {
    const { p } = await this.parcela(parcelaId);
    if (!p.paga) throw new ConflictException('Esta parcela não está paga.');
    await this.financeiro.estornarParcelaReceita(parcelaId);
    return (await this.parcela(parcelaId)).p;
  }

  // ─── Boletos ────────────────────────────────────────────────────────────────

  private async exigirFinanceiro(user: JwtPayload) {
    if (!(await this.temFinanceiro(user)))
      throw new ForbiddenException(
        'Para gerar boletos, é preciso ter o módulo Financeiro contratado. As parcelas ficam registradas mesmo assim.',
      );
  }

  /** Boletos das parcelas em aberto que ainda não têm boleto. */
  async gerarBoletos(id: number, user: JwtPayload) {
    await this.exigirFinanceiro(user);
    const c = await this.carregar(id);
    this.exigirAtivo(c);
    const parcelas = (await this.parcelasDoContrato(id)).filter(
      (p) => !p.paga && !p.temBoleto,
    );
    for (const p of parcelas) await this.criarBoleto(c, p);
    return { criados: parcelas.length, contrato: await this.buscar(id) };
  }

  async gerarBoletoDaParcela(parcelaId: number, user: JwtPayload) {
    await this.exigirFinanceiro(user);
    const { p } = await this.parcela(parcelaId);
    const c = await this.carregar(p.contratoId);
    this.exigirAtivo(c);
    if (p.paga) throw new ConflictException('Esta parcela já está paga.');
    if (p.temBoleto) throw new ConflictException('Esta parcela já tem boleto.');
    await this.criarBoleto(c, p);
    return (await this.parcela(parcelaId)).p;
  }

  private async criarBoleto(c: ContratoHonorariosEntity, p: LinhaParcela) {
    const [servico] = c.servicoId
      ? await consultar<{ descricao: string }>(
          this.m,
          'SELECT descricao FROM servicos WHERE id = $1',
          [c.servicoId],
        )
      : [];
    const b = await this.financeiro.createBoleto({
      escritorioId: c.escritorioId,
      modeloId: c.modeloBoletoId,
      pessoaId: c.clienteId,
      clienteNome: p.cliente,
      itemVenda: servico?.descricao ?? ITEM_PADRAO,
      valor: p.valor,
      vencimento: p.vencimento,
      instrucoes: `Contrato de honorários nº ${c.numero} - ${NOMES_TIPO_PARCELA[p.tipo]} - parcela ${p.numeroParcela} - vencimento ${dataBr(p.vencimento)}`,
      enviarEmail: c.enviaEmail,
    });
    await this.parcelasRepo.update(
      { receitaParcelaId: p.id },
      { boletoId: b.id },
    );
  }

  // ─── Documento do contrato ──────────────────────────────────────────────────

  private apagarArquivo(path: string | null) {
    if (!path) return;
    try {
      const full = resolveUploadedPath(PASTA_CONTRATOS, path);
      if (existsSync(full)) unlinkSync(full);
    } catch (e) {
      this.logger.warn(
        `Arquivo do contrato não apagado: ${(e as Error).message}`,
      );
    }
  }

  async anexarDocumento(id: number, file: Express.Multer.File) {
    const c = await this.carregar(id);
    this.apagarArquivo(c.documentoPath);
    await this.repo.update(
      { id },
      {
        documentoNome: file.originalname,
        documentoPath: file.path,
        documentoMime: file.mimetype,
        documentoSize: file.size,
      },
    );
    return this.buscar(id);
  }

  async documento(id: number) {
    const c = await this.carregar(id);
    if (!c.documentoPath)
      throw new NotFoundException('Este contrato não tem documento anexado.');
    return {
      path: resolveUploadedPath(PASTA_CONTRATOS, c.documentoPath),
      mime: c.documentoMime,
      nome: c.documentoNome,
    };
  }

  async removerDocumento(id: number): Promise<void> {
    const c = await this.carregar(id);
    this.apagarArquivo(c.documentoPath);
    await this.repo.update(
      { id },
      {
        documentoNome: null,
        documentoPath: null,
        documentoMime: null,
        documentoSize: null,
      },
    );
  }
}
