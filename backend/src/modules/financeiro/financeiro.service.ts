/*
 * FinanceiroService — lógica de negócio do módulo financeiro.
 * Cobre: Receitas, Despesas, Rascunhos, Contratos e relatórios (Fluxo de Caixa e DRE).
 * Isolamento multi-tenant em todas as queries via tenantId do JwtPayload.
 * Soft delete via DeleteDateColumn (@DeleteDateColumn) em todas as entidades.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, IsNull, Repository } from 'typeorm';
import { existsSync, unlinkSync } from 'fs';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { ReceitaEntity } from './entities/receita.entity';
import { ReceitaParcelaEntity } from './entities/receita-parcela.entity';
import { ReceitaItemEntity } from './entities/receita-item.entity';
import { DespesaEntity } from './entities/despesa.entity';
import { DespesaParcelaEntity } from './entities/despesa-parcela.entity';
import { DespesaItemEntity } from './entities/despesa-item.entity';
import { RascunhoEntity } from './entities/rascunho.entity';
import { RascunhoItemEntity } from './entities/rascunho-item.entity';
import { RascunhoParcelaEntity } from './entities/rascunho-parcela.entity';
import { ContratoFinanceiroEntity } from './entities/contrato-financeiro.entity';
import { stripProtectedFields, tenantIdOf } from 'src/common/tenant';
import { ConfigBoletoEntity } from './entities/config-boleto.entity';
import { BoletoEntity } from './entities/boleto.entity';
import { ModeloNotaEntity } from './entities/modelo-nota.entity';
import { ConfigComissaoEntity } from './entities/config-comissao.entity';
import { ExtratoBancarioEntity } from './entities/extrato-bancario.entity';
import { TituloCobrancaEntity } from './entities/titulo-cobranca.entity';
import { ConfigPropostaEntity } from './entities/config-proposta.entity';
import { PropostaEntity } from './entities/proposta.entity';
import { PropostaItemEntity } from './entities/proposta-item.entity';
import { parseOfx } from './ofx-parser.util';

@Injectable()
export class FinanceiroService {
  constructor(
    @InjectRepository(ReceitaEntity)
    private readonly receitasRepo: Repository<ReceitaEntity>,

    @InjectRepository(ReceitaParcelaEntity)
    private readonly receitasParcelasRepo: Repository<ReceitaParcelaEntity>,

    @InjectRepository(ReceitaItemEntity)
    private readonly receitasItensRepo: Repository<ReceitaItemEntity>,

    @InjectRepository(DespesaEntity)
    private readonly despesasRepo: Repository<DespesaEntity>,

    @InjectRepository(DespesaParcelaEntity)
    private readonly despesasParcelasRepo: Repository<DespesaParcelaEntity>,

    @InjectRepository(DespesaItemEntity)
    private readonly despesasItensRepo: Repository<DespesaItemEntity>,

    @InjectRepository(RascunhoEntity)
    private readonly rascunhosRepo: Repository<RascunhoEntity>,
    @InjectRepository(RascunhoItemEntity)
    private readonly rascunhosItensRepo: Repository<RascunhoItemEntity>,
    @InjectRepository(RascunhoParcelaEntity)
    private readonly rascunhosParcelasRepo: Repository<RascunhoParcelaEntity>,

    @InjectRepository(ContratoFinanceiroEntity)
    private readonly contratosRepo: Repository<ContratoFinanceiroEntity>,

    @InjectRepository(ConfigBoletoEntity)
    private readonly configBoletosRepo: Repository<ConfigBoletoEntity>,

    @InjectRepository(BoletoEntity)
    private readonly boletosRepo: Repository<BoletoEntity>,

    @InjectRepository(ModeloNotaEntity)
    private readonly modelosNotasRepo: Repository<ModeloNotaEntity>,

    @InjectRepository(ConfigComissaoEntity)
    private readonly configComissoesRepo: Repository<ConfigComissaoEntity>,

    @InjectRepository(ExtratoBancarioEntity)
    private readonly extratoBancarioRepo: Repository<ExtratoBancarioEntity>,

    @InjectRepository(TituloCobrancaEntity)
    private readonly titulosCobrancaRepo: Repository<TituloCobrancaEntity>,

    @InjectRepository(ConfigPropostaEntity)
    private readonly configPropostasRepo: Repository<ConfigPropostaEntity>,

    @InjectRepository(PropostaEntity)
    private readonly propostasRepo: Repository<PropostaEntity>,

    @InjectRepository(PropostaItemEntity)
    private readonly propostaItensRepo: Repository<PropostaItemEntity>,
  ) {}

  // ─── Helpers ────────────────────────────────────────────────────────────────

  // Sempre um uuid válido (lança 403 se o usuário não tiver tenant). Nunca retorna null,
  // pois o TypeORM ignora silenciosamente `where: { tenantId: null }` e devolveria
  // registros de todos os clientes.
  private tenantWhere(user: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(user) };
  }

  // ─── Modelos de Notas ───────────────────────────────────────────────────────

  findAllModelosNotas(user: JwtPayload) {
    return this.modelosNotasRepo.find({
      where: { ...this.tenantWhere(user), deletedAt: IsNull() },
      order: { nome: 'ASC' },
    });
  }

  async createModeloNota(body: Record<string, unknown>, user: JwtPayload) {
    if (body.padrao) {
      await this.modelosNotasRepo.update(
        { ...this.tenantWhere(user), deletedAt: IsNull() } as FindOptionsWhere<ModeloNotaEntity>,
        { padrao: false },
      );
    }
    const modelo = this.modelosNotasRepo.create({
      nome: String(body.nome ?? ''),
      tipo: (body.tipo as string) || 'NF-e',
      conteudo: (body.conteudo as string) || null,
      padrao: !!body.padrao,
      tenantId: tenantIdOf(user),
    });
    return this.modelosNotasRepo.save(modelo);
  }

  async updateModeloNota(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const modelo = await this.modelosNotasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!modelo) throw new NotFoundException('Modelo de nota não encontrado');

    if (body.padrao) {
      await this.modelosNotasRepo.update(
        { ...this.tenantWhere(user), deletedAt: IsNull() } as FindOptionsWhere<ModeloNotaEntity>,
        { padrao: false },
      );
    }
    Object.assign(modelo, {
      nome: body.nome !== undefined ? String(body.nome) : modelo.nome,
      tipo: body.tipo !== undefined ? String(body.tipo) : modelo.tipo,
      conteudo: body.conteudo !== undefined ? (body.conteudo as string) : modelo.conteudo,
      padrao: body.padrao !== undefined ? !!body.padrao : modelo.padrao,
    });
    return this.modelosNotasRepo.save(modelo);
  }

  async setPadraoModeloNota(id: number, user: JwtPayload) {
    const modelo = await this.modelosNotasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!modelo) throw new NotFoundException('Modelo de nota não encontrado');

    await this.modelosNotasRepo.update(
      { ...this.tenantWhere(user), deletedAt: IsNull() } as FindOptionsWhere<ModeloNotaEntity>,
      { padrao: false },
    );
    modelo.padrao = true;
    return this.modelosNotasRepo.save(modelo);
  }

  async removeModeloNota(id: number, user: JwtPayload) {
    const modelo = await this.modelosNotasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!modelo) throw new NotFoundException('Modelo de nota não encontrado');
    await this.modelosNotasRepo.softDelete(id);
  }

  // ─── Receitas ────────────────────────────────────────────────────────────────

  private receitasBaseQb(user: JwtPayload) {
    return this.receitasRepo
      .createQueryBuilder('r')
      .leftJoin('pessoas', 'c', 'c.id = r.cliente_id')
      .leftJoin('pessoas', 'v', 'v.id = r.vendedor_id')
      .leftJoin('escritorios', 'e', 'e.id = r.escritorio_id')
      .leftJoin('fin_modelos_notas', 'mn', 'mn.id = r.modelo_id')
      .leftJoin(
        'tabelas_itens',
        'cc',
        "cc.id = r.centro_custo_id AND cc.tipo = 'centros-custos'",
      )
      .leftJoin(
        'tabelas_itens',
        'to2',
        "to2.id = r.tipo_operacao_id AND to2.tipo = 'tipo-operacao'",
      )
      .leftJoin(
        'tabelas_itens',
        'sr',
        "sr.id = r.serie_id AND sr.tipo = 'series-nfe'",
      )
      .leftJoin(
        'tabelas_itens',
        'no2',
        "no2.id = r.natureza_operacao_id AND no2.tipo = 'natureza-operacao'",
      )
      .select([
        'r.id AS id',
        'r.data AS data',
        'r.numero_documento AS numero_documento',
        'r.doc_interno AS doc_interno',
        'r.cliente_id AS cliente_id',
        'r.vendedor_id AS vendedor_id',
        'r.escritorio_id AS escritorio_id',
        'r.centro_custo_id AS centro_custo_id',
        'r.tipo_operacao_id AS tipo_operacao_id',
        'r.serie_id AS serie_id',
        'r.natureza_operacao_id AS natureza_operacao_id',
        'r.total_liquido AS total_liquido',
        'r.status AS status',
        'r.observacoes AS observacoes',
        'r.anexo_nome AS anexo_nome',
        'r.nota AS nota',
        'r.rps AS rps',
        'r.modelo_id AS modelo_id',
        'r.homologacao AS homologacao',
        'r.situacao AS situacao',
        'r.transmitida AS transmitida',
        'r.tipo_documento AS tipo_documento',
        'c.nome AS cliente',
        'v.nome AS vendedor',
        'e.escritorio AS escritorio',
        'cc.descricao AS "centroCusto"',
        'to2.descricao AS "tipoOperacao"',
        'sr.descricao AS serie',
        'no2.descricao AS "naturezaOperacao"',
        'mn.nome AS modelo',
        `(SELECT MIN(p.vencimento) FROM fin_receitas_parcelas p
          WHERE p.receita_id = r.id AND p.deleted_at IS NULL AND p.status = 'aberto') AS vencimento`,
        `(SELECT COALESCE(SUM(p.valor_recebido), 0) FROM fin_receitas_parcelas p
          WHERE p.receita_id = r.id AND p.deleted_at IS NULL) AS total_recebido`,
        // Totais do topo da consulta: o que falta receber e o que já venceu sem receber.
        `(SELECT COALESCE(SUM(p.valor), 0) FROM fin_receitas_parcelas p
          WHERE p.receita_id = r.id AND p.deleted_at IS NULL AND p.status = 'aberto') AS total_aberto`,
        `(SELECT COALESCE(SUM(p.valor), 0) FROM fin_receitas_parcelas p
          WHERE p.receita_id = r.id AND p.deleted_at IS NULL AND p.status = 'aberto'
            AND p.vencimento < CURRENT_DATE) AS total_vencido`,
      ])
      .where('r.tenant_id = :tenantId', { tenantId: tenantIdOf(user) })
      .andWhere('r.deleted_at IS NULL');
  }

  private mapReceitaRow(r: Record<string, unknown>) {
    return {
      id: r.id as number,
      data: r.data as string,
      numeroDocumento: r.numero_documento as string | null,
      docInterno: r.doc_interno as string | null,
      clienteId: r.cliente_id as number | null,
      cliente: r.cliente as string | null,
      vendedorId: r.vendedor_id as number | null,
      vendedor: r.vendedor as string | null,
      escritorioId: r.escritorio_id as number | null,
      escritorio: r.escritorio as string | null,
      centroCustoId: r.centro_custo_id as number | null,
      centroCusto: r.centroCusto as string | null,
      tipoOperacaoId: r.tipo_operacao_id as number | null,
      tipoOperacao: r.tipoOperacao as string | null,
      serieId: r.serie_id as number | null,
      serie: r.serie as string | null,
      naturezaOperacaoId: r.natureza_operacao_id as number | null,
      naturezaOperacao: r.naturezaOperacao as string | null,
      totalLiquido: r.total_liquido as number,
      status: r.status as string,
      observacoes: r.observacoes as string | null,
      anexoNome: r.anexo_nome as string | null,
      nota: r.nota as string | null,
      rps: r.rps as string | null,
      modeloId: r.modelo_id as number | null,
      modelo: r.modelo as string | null,
      homologacao: r.homologacao as boolean,
      situacao: r.situacao as string,
      transmitida: r.transmitida as boolean,
      tipoDocumento: r.tipo_documento as string,
      vencimento: r.vencimento as string | null,
      totalRecebido: Number(r.total_recebido ?? 0),
      totalAberto: Number(r.total_aberto ?? 0),
      totalVencido: Number(r.total_vencido ?? 0),
    };
  }

  private applyReceitasFiltros(
    qb: ReturnType<FinanceiroService['receitasBaseQb']>,
    query: Record<string, string>,
  ) {
    if (query.status) qb.andWhere('r.status = :status', { status: query.status });
    if (query.transmitida === 'true') qb.andWhere('r.transmitida = true');
    if (query.transmitida === 'false') qb.andWhere('r.transmitida = false');
    if (query.cliente_id)
      qb.andWhere('r.cliente_id = :clienteId', { clienteId: Number(query.cliente_id) });
    if (query.escritorio_id)
      qb.andWhere('r.escritorio_id = :escritorioId', { escritorioId: Number(query.escritorio_id) });
    if (query.modelo_id)
      qb.andWhere('r.modelo_id = :modeloId', { modeloId: Number(query.modelo_id) });
    if (query.centro_custo_id)
      qb.andWhere('r.centro_custo_id = :centroCustoId', { centroCustoId: Number(query.centro_custo_id) });
    if (query.data_de) qb.andWhere('r.data >= :dataDe', { dataDe: query.data_de });
    if (query.data_ate) qb.andWhere('r.data <= :dataAte', { dataAte: query.data_ate });
    if (query.vencimento_de || query.vencimento_ate) {
      const condicoes = ['p.receita_id = r.id', 'p.deleted_at IS NULL'];
      if (query.vencimento_de) condicoes.push('p.vencimento >= :vencimentoDe');
      if (query.vencimento_ate) condicoes.push('p.vencimento <= :vencimentoAte');
      qb.andWhere(
        `EXISTS (SELECT 1 FROM fin_receitas_parcelas p WHERE ${condicoes.join(' AND ')})`,
        { vencimentoDe: query.vencimento_de, vencimentoAte: query.vencimento_ate },
      );
    }
    if (query.forma_pagamento_id) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM fin_receitas_parcelas p WHERE p.receita_id = r.id AND p.deleted_at IS NULL AND p.forma_pagamento_id = :formaPagamentoId)`,
        { formaPagamentoId: Number(query.forma_pagamento_id) },
      );
    }
    if (query.tipo_operacao_id)
      qb.andWhere('r.tipo_operacao_id = :tipoOperacaoId', { tipoOperacaoId: Number(query.tipo_operacao_id) });
    if (query.serie_id)
      qb.andWhere('r.serie_id = :serieId', { serieId: Number(query.serie_id) });
    if (query.vendedor_id)
      qb.andWhere('r.vendedor_id = :vendedorId', { vendedorId: Number(query.vendedor_id) });
    if (query.recebimento_de || query.recebimento_ate) {
      const condicoes = ['p.receita_id = r.id', 'p.deleted_at IS NULL'];
      if (query.recebimento_de) condicoes.push('p.data_recebimento >= :recebimentoDe');
      if (query.recebimento_ate) condicoes.push('p.data_recebimento <= :recebimentoAte');
      qb.andWhere(
        `EXISTS (SELECT 1 FROM fin_receitas_parcelas p WHERE ${condicoes.join(' AND ')})`,
        { recebimentoDe: query.recebimento_de, recebimentoAte: query.recebimento_ate },
      );
    }
    return qb;
  }

  async findAllReceitas(user: JwtPayload, query: Record<string, string>) {
    const qb = this.applyReceitasFiltros(this.receitasBaseQb(user), query);
    qb.orderBy('r.data', 'DESC').addOrderBy('r.id', 'DESC');

    const rows = await qb.getRawMany();
    return rows.map((r) => this.mapReceitaRow(r));
  }

  async findRelatorioTitulosReceitas(
    user: JwtPayload,
    query: Record<string, string>,
    incluirItens: boolean,
  ) {
    const qb = this.applyReceitasFiltros(this.receitasBaseQb(user), query);
    qb.orderBy('r.data', 'DESC').addOrderBy('r.id', 'DESC');

    const rows = await qb.getRawMany();
    const receitas = rows.map((r) => this.mapReceitaRow(r));
    const receitaIds = receitas.map((r) => r.id);
    if (receitaIds.length === 0) return { receitas: [], parcelas: [], itens: [] };

    const parcelas = await this.receitasParcelasRepo.find({
      where: { receitaId: In(receitaIds), tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<ReceitaParcelaEntity>,
      order: { receitaId: 'ASC', numeroParcela: 'ASC' },
    });

    let itens: ReceitaItemEntity[] = [];
    if (incluirItens) {
      itens = await this.receitasItensRepo.find({
        where: { receitaId: In(receitaIds), tenantId: tenantIdOf(user) } as FindOptionsWhere<ReceitaItemEntity>,
        order: { receitaId: 'ASC', id: 'ASC' },
      });
    }

    return { receitas, parcelas, itens };
  }

  async findOneReceita(id: number, user: JwtPayload) {
    const row = await this.receitasBaseQb(user)
      .andWhere('r.id = :id', { id })
      .getRawOne();
    if (!row) throw new NotFoundException('Receita não encontrada');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parcelas = await this.receitasParcelasRepo.find({
      where: { receitaId: id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
      order: { numeroParcela: 'ASC' },
    });

    const itens = await this.receitasItensRepo.find({
      where: { receitaId: id, tenantId: tenantIdOf(user) } as any,
      order: { id: 'ASC' },
    });

    return { ...this.mapReceitaRow(row), parcelas, itens };
  }

  async createReceita(body: Record<string, unknown>, user: JwtPayload) {
    const { parcelas: parcelasInput, ...receitaData } = body as {
      parcelas?: Array<Record<string, unknown>>;
      [key: string]: unknown;
    };

    const receita = this.receitasRepo.create({
      ...(stripProtectedFields(receitaData) as Partial<ReceitaEntity>),
      tenantId: tenantIdOf(user),
    });
    const saved = await this.receitasRepo.save(receita);

    if (Array.isArray(parcelasInput) && parcelasInput.length > 0) {
      const parcelas = parcelasInput.map((p, i) =>
        this.receitasParcelasRepo.create({
          ...(stripProtectedFields(p) as Partial<ReceitaParcelaEntity>),
          receitaId: saved.id,
          numeroParcela: (p.numeroParcela as number) ?? i + 1,
          tenantId: tenantIdOf(user),
        }),
      );
      await this.receitasParcelasRepo.save(parcelas);
    }

    return this.findOneReceita(saved.id, user);
  }

  async updateReceita(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const receita = await this.receitasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!receita) throw new NotFoundException('Receita não encontrada');

    Object.assign(receita, stripProtectedFields(body));
    await this.receitasRepo.save(receita);
    return this.findOneReceita(id, user);
  }

  async removeReceita(id: number, user: JwtPayload) {
    const receita = await this.receitasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!receita) throw new NotFoundException('Receita não encontrada');
    if (receita.status !== 'aberto') {
      throw new BadRequestException('Apenas receitas com status "aberto" podem ser excluídas');
    }
    await this.receitasRepo.softDelete({ id, ...this.tenantWhere(user) });
  }

  findParcelasReceita(receitaId: number, user: JwtPayload) {
    return this.receitasParcelasRepo.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { receitaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
      order: { numeroParcela: 'ASC' },
    });
  }

  async quitarParcelaReceita(parcelaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const parcela = await this.receitasParcelasRepo.findOne({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { id: parcelaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');

    parcela.status = 'quitado';
    parcela.dataRecebimento = (body.dataRecebimento as string) ?? null;
    parcela.valorRecebido = body.valorRecebido != null ? Number(body.valorRecebido) : null;
    parcela.contaId = body.contaId != null ? Number(body.contaId) : parcela.contaId;
    parcela.documento = body.documento != null ? String(body.documento) : parcela.documento;
    await this.receitasParcelasRepo.save(parcela);

    // Atualiza status da receita-pai se todas as parcelas estiverem quitadas
    await this.syncStatusReceita(parcela.receitaId, user);

    return parcela;
  }

  async estornarParcelaReceita(parcelaId: number, user: JwtPayload) {
    const parcela = await this.receitasParcelasRepo.findOne({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { id: parcelaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');

    parcela.status = 'aberto';
    parcela.dataRecebimento = null;
    parcela.valorRecebido = null;
    await this.receitasParcelasRepo.save(parcela);

    await this.syncStatusReceita(parcela.receitaId, user);

    return parcela;
  }

  async quitarReceita(receitaId: number, user: JwtPayload) {
    await this.assertReceitaDoTenant(receitaId, user);
    const parcelasAbertas = await this.receitasParcelasRepo.find({
      where: { receitaId, tenantId: tenantIdOf(user), deletedAt: IsNull(), status: 'aberto' } as FindOptionsWhere<ReceitaParcelaEntity>,
    });
    const hoje = new Date().toISOString().slice(0, 10);
    for (const p of parcelasAbertas) {
      p.status = 'quitado';
      p.dataRecebimento = hoje;
      p.valorRecebido = p.valor;
    }
    if (parcelasAbertas.length > 0) await this.receitasParcelasRepo.save(parcelasAbertas);
    await this.receitasRepo.update(receitaId, { status: 'quitado' });
    return this.findOneReceita(receitaId, user);
  }

  async estornarReceita(receitaId: number, user: JwtPayload) {
    await this.assertReceitaDoTenant(receitaId, user);
    const parcelasQuitadas = await this.receitasParcelasRepo.find({
      where: { receitaId, tenantId: tenantIdOf(user), deletedAt: IsNull(), status: 'quitado' } as FindOptionsWhere<ReceitaParcelaEntity>,
    });
    for (const p of parcelasQuitadas) {
      p.status = 'aberto';
      p.dataRecebimento = null;
      p.valorRecebido = null;
    }
    if (parcelasQuitadas.length > 0) await this.receitasParcelasRepo.save(parcelasQuitadas);
    await this.receitasRepo.update(receitaId, { status: 'aberto' });
    return this.findOneReceita(receitaId, user);
  }

  private async syncStatusReceita(receitaId: number, user: JwtPayload) {
    const todasParcelas = await this.receitasParcelasRepo.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { receitaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
    });
    if (todasParcelas.length === 0) return;

    const todasQuitadas = todasParcelas.every((p) => p.status === 'quitado');
    const novoStatus = todasQuitadas ? 'quitado' : 'aberto';

    await this.receitasRepo.update({ id: receitaId, ...this.tenantWhere(user) }, { status: novoStatus });
  }

  // ─── Itens de venda da Receita ──────────────────────────────────────────────

  private async assertReceitaDoTenant(receitaId: number, user: JwtPayload) {
    const receita = await this.receitasRepo.findOne({
      where: { id: receitaId, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!receita) throw new NotFoundException('Receita não encontrada');
    return receita;
  }

  private async recalcularTotalReceita(receitaId: number) {
    const itens = await this.receitasItensRepo.find({ where: { receitaId } });
    const total = itens.reduce((s, i) => s + Number(i.valorLiquido), 0);
    await this.receitasRepo.update(receitaId, { totalLiquido: total });
    return total;
  }

  findItensReceita(receitaId: number, user: JwtPayload) {
    return this.receitasItensRepo.find({
      where: { receitaId, tenantId: tenantIdOf(user) } as FindOptionsWhere<ReceitaItemEntity>,
      order: { id: 'ASC' },
    });
  }

  async createItemReceita(receitaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const receita = await this.assertReceitaDoTenant(receitaId, user);

    if (receita.tipoDocumento === 'nfse') {
      const qtdItens = await this.receitasItensRepo.count({
        where: { receitaId, tenantId: tenantIdOf(user) } as FindOptionsWhere<ReceitaItemEntity>,
      });
      if (qtdItens >= 1) {
        throw new BadRequestException('Notas de serviço (NFSe) permitem apenas 1 item.');
      }
    }

    const qtd = Number(body.qtd) || 0;
    const valorUnitario = Number(body.valorUnitario) || 0;
    const desconto = Number(body.desconto) || 0;
    const valorTotal = qtd * valorUnitario;
    const item = this.receitasItensRepo.create({
      receitaId,
      tenantId: tenantIdOf(user),
      codigo: (body.codigo as string) || null,
      descricao: String(body.descricao ?? ''),
      complemento: (body.complemento as string) || null,
      um: (body.um as string) || 'UN',
      qtd,
      valorUnitario,
      valorTotal,
      desconto,
      valorLiquido: valorTotal - desconto,
      numeroPedido: (body.numeroPedido as string) || null,
      itemPedido: (body.itemPedido as string) || null,
    });
    const saved = await this.receitasItensRepo.save(item);
    await this.recalcularTotalReceita(receitaId);
    return saved;
  }

  async updateItemReceita(itemId: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.receitasItensRepo.findOne({
      where: { id: itemId, tenantId: tenantIdOf(user) } as FindOptionsWhere<ReceitaItemEntity>,
    });
    if (!item) throw new NotFoundException('Item não encontrado');

    const qtd = Number(body.qtd) || 0;
    const valorUnitario = Number(body.valorUnitario) || 0;
    const desconto = Number(body.desconto) || 0;
    const valorTotal = qtd * valorUnitario;
    item.codigo = (body.codigo as string) || null;
    item.descricao = String(body.descricao ?? '');
    item.complemento = (body.complemento as string) || null;
    item.um = (body.um as string) || 'UN';
    item.qtd = qtd;
    item.valorUnitario = valorUnitario;
    item.valorTotal = valorTotal;
    item.desconto = desconto;
    item.valorLiquido = valorTotal - desconto;
    item.numeroPedido = (body.numeroPedido as string) || null;
    item.itemPedido = (body.itemPedido as string) || null;

    const saved = await this.receitasItensRepo.save(item);
    await this.recalcularTotalReceita(item.receitaId);
    return saved;
  }

  async removeItemReceita(itemId: number, user: JwtPayload) {
    const item = await this.receitasItensRepo.findOne({
      where: { id: itemId, tenantId: tenantIdOf(user) } as FindOptionsWhere<ReceitaItemEntity>,
    });
    if (!item) throw new NotFoundException('Item não encontrado');
    await this.receitasItensRepo.delete(item.id);
    await this.recalcularTotalReceita(item.receitaId);
  }

  // ─── Fatura / Duplicatas (parcelas) da Receita ─────────────────────────────

  async gerarParcelasReceita(receitaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const receita = await this.assertReceitaDoTenant(receitaId, user);

    const formaPagamentoId = Number(body.formaPagamentoId);
    const primeiroVencimento = body.primeiroVencimento as string;
    if (!formaPagamentoId || !primeiroVencimento) {
      throw new BadRequestException('Forma de pagamento e 1º vencimento são obrigatórios');
    }

    const existentes = await this.receitasParcelasRepo.find({
      where: { receitaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<ReceitaParcelaEntity>,
    });
    if (existentes.some((p) => p.status === 'quitado')) {
      throw new BadRequestException(
        'Já existem parcelas quitadas para esta receita. Estorne-as antes de gerar novas parcelas.',
      );
    }
    if (existentes.length > 0) {
      await this.receitasParcelasRepo.delete(existentes.map((p) => p.id));
    }

    const formaPagamentoRows = await this.receitasRepo.manager.query(
      'SELECT num_parcelas, intervalo_parcelas FROM formas_pagamento WHERE id = $1',
      [formaPagamentoId],
    );
    const formaPagamento = formaPagamentoRows[0];
    if (!formaPagamento) throw new NotFoundException('Forma de pagamento não encontrada');

    const numParcelas = Number(formaPagamento.num_parcelas) || 1;
    const intervaloDias = Number(formaPagamento.intervalo_parcelas) > 0
      ? Number(formaPagamento.intervalo_parcelas)
      : 30;

    const valorTotal = Number(receita.totalLiquido) || 0;
    const valorBase = Math.floor((valorTotal / numParcelas) * 100) / 100;

    const parcelas: ReceitaParcelaEntity[] = [];
    for (let i = 0; i < numParcelas; i++) {
      const vencimento = new Date(primeiroVencimento + 'T12:00:00');
      vencimento.setDate(vencimento.getDate() + i * intervaloDias);
      const valor = i === numParcelas - 1
        ? Math.round((valorTotal - valorBase * (numParcelas - 1)) * 100) / 100
        : valorBase;

      parcelas.push(
        this.receitasParcelasRepo.create({
          receitaId,
          tenantId: tenantIdOf(user),
          numeroParcela: i + 1,
          valor,
          vencimento: vencimento.toISOString().slice(0, 10),
          formaPagamentoId,
          status: 'aberto',
        }),
      );
    }
    await this.receitasParcelasRepo.save(parcelas);
    await this.syncStatusReceita(receitaId, user);

    return this.findParcelasReceita(receitaId, user);
  }

  async updateParcelaReceita(parcelaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const parcela = await this.receitasParcelasRepo.findOne({
      where: { id: parcelaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<ReceitaParcelaEntity>,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');
    if (parcela.status === 'quitado') {
      throw new BadRequestException('Estorne a parcela antes de editar vencimento ou valor.');
    }

    if (body.vencimento !== undefined) parcela.vencimento = body.vencimento as string;
    if (body.valor !== undefined) parcela.valor = Number(body.valor);
    await this.receitasParcelasRepo.save(parcela);

    return parcela;
  }

  // ─── Anexo de documento da Receita ─────────────────────────────────────────

  async uploadAnexoReceita(receitaId: number, user: JwtPayload, file: Express.Multer.File) {
    const receita = await this.assertReceitaDoTenant(receitaId, user);
    if (receita.anexoPath && existsSync(receita.anexoPath)) {
      unlinkSync(receita.anexoPath);
    }
    receita.anexoNome = file.originalname;
    receita.anexoPath = file.path;
    receita.anexoSize = file.size;
    receita.anexoMime = file.mimetype;
    await this.receitasRepo.save(receita);
    return this.findOneReceita(receitaId, user);
  }

  async getAnexoReceita(receitaId: number, user: JwtPayload) {
    const receita = await this.assertReceitaDoTenant(receitaId, user);
    if (!receita.anexoPath) throw new NotFoundException('Nenhum documento anexado');
    return { path: receita.anexoPath, mime: receita.anexoMime, nome: receita.anexoNome };
  }

  async removeAnexoReceita(receitaId: number, user: JwtPayload) {
    const receita = await this.assertReceitaDoTenant(receitaId, user);
    if (receita.anexoPath && existsSync(receita.anexoPath)) {
      unlinkSync(receita.anexoPath);
    }
    receita.anexoNome = null;
    receita.anexoPath = null;
    receita.anexoSize = null;
    receita.anexoMime = null;
    await this.receitasRepo.save(receita);
  }

  // ─── Despesas ────────────────────────────────────────────────────────────────

  private despesasBaseQb(user: JwtPayload) {
    return this.despesasRepo
      .createQueryBuilder('d')
      .leftJoin('pessoas', 'f', 'f.id = d.fornecedor_id')
      .leftJoin('escritorios', 'e', 'e.id = d.escritorio_id')
      .leftJoin(
        'tabelas_itens',
        'cc',
        "cc.id = d.centro_custo_id AND cc.tipo = 'centros-custos'",
      )
      .select([
        'd.id AS id',
        'd.data_compra AS data_compra',
        'd.numero_documento AS numero_documento',
        'd.doc_interno AS doc_interno',
        'd.fornecedor_id AS fornecedor_id',
        'd.escritorio_id AS escritorio_id',
        'd.centro_custo_id AS centro_custo_id',
        'd.total_compra AS total_compra',
        'd.status AS status',
        'd.observacoes AS observacoes',
        'd.anexo_nome AS anexo_nome',
        'f.nome AS fornecedor',
        'e.escritorio AS escritorio',
        'cc.descricao AS "centroCusto"',
        `(SELECT MIN(p.vencimento) FROM fin_despesas_parcelas p
          WHERE p.despesa_id = d.id AND p.deleted_at IS NULL AND p.status = 'aberto') AS vencimento`,
        // Totais do topo da consulta: pago, a pagar e vencido sem pagar.
        `(SELECT COALESCE(SUM(p.valor_pago), 0) FROM fin_despesas_parcelas p
          WHERE p.despesa_id = d.id AND p.deleted_at IS NULL) AS total_pago`,
        `(SELECT COALESCE(SUM(p.valor), 0) FROM fin_despesas_parcelas p
          WHERE p.despesa_id = d.id AND p.deleted_at IS NULL AND p.status = 'aberto') AS total_aberto`,
        `(SELECT COALESCE(SUM(p.valor), 0) FROM fin_despesas_parcelas p
          WHERE p.despesa_id = d.id AND p.deleted_at IS NULL AND p.status = 'aberto'
            AND p.vencimento < CURRENT_DATE) AS total_vencido`,
      ])
      .where('d.tenant_id = :tenantId', { tenantId: tenantIdOf(user) })
      .andWhere('d.deleted_at IS NULL');
  }

  private mapDespesaRow(r: Record<string, unknown>) {
    return {
      id: r.id as number,
      dataCompra: r.data_compra as string,
      numeroDocumento: r.numero_documento as string | null,
      docInterno: r.doc_interno as string | null,
      fornecedorId: r.fornecedor_id as number | null,
      fornecedor: r.fornecedor as string | null,
      escritorioId: r.escritorio_id as number | null,
      escritorio: r.escritorio as string | null,
      centroCustoId: r.centro_custo_id as number | null,
      centroCusto: r.centroCusto as string | null,
      totalCompra: r.total_compra as number,
      status: r.status as string,
      observacoes: r.observacoes as string | null,
      anexoNome: r.anexo_nome as string | null,
      vencimento: r.vencimento as string | null,
      totalPago: Number(r.total_pago ?? 0),
      totalAberto: Number(r.total_aberto ?? 0),
      totalVencido: Number(r.total_vencido ?? 0),
    };
  }

  private applyDespesasFiltros(
    qb: ReturnType<FinanceiroService['despesasBaseQb']>,
    query: Record<string, string>,
  ) {
    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.fornecedor_id)
      qb.andWhere('d.fornecedor_id = :fornecedorId', { fornecedorId: Number(query.fornecedor_id) });
    if (query.escritorio_id)
      qb.andWhere('d.escritorio_id = :escritorioId', { escritorioId: Number(query.escritorio_id) });
    if (query.centro_custo_id)
      qb.andWhere('d.centro_custo_id = :centroCustoId', { centroCustoId: Number(query.centro_custo_id) });
    if (query.data_de) qb.andWhere('d.data_compra >= :dataDe', { dataDe: query.data_de });
    if (query.data_ate) qb.andWhere('d.data_compra <= :dataAte', { dataAte: query.data_ate });
    if (query.vencimento_de || query.vencimento_ate) {
      const condicoes = ['p.despesa_id = d.id', 'p.deleted_at IS NULL'];
      if (query.vencimento_de) condicoes.push('p.vencimento >= :vencimentoDe');
      if (query.vencimento_ate) condicoes.push('p.vencimento <= :vencimentoAte');
      qb.andWhere(
        `EXISTS (SELECT 1 FROM fin_despesas_parcelas p WHERE ${condicoes.join(' AND ')})`,
        { vencimentoDe: query.vencimento_de, vencimentoAte: query.vencimento_ate },
      );
    }
    if (query.forma_pagamento_id) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM fin_despesas_parcelas p WHERE p.despesa_id = d.id AND p.deleted_at IS NULL AND p.forma_pagamento_id = :formaPagamentoId)`,
        { formaPagamentoId: Number(query.forma_pagamento_id) },
      );
    }
    return qb;
  }

  async findAllDespesas(user: JwtPayload, query: Record<string, string>) {
    const qb = this.applyDespesasFiltros(this.despesasBaseQb(user), query);
    qb.orderBy('d.data_compra', 'DESC').addOrderBy('d.id', 'DESC');

    const rows = await qb.getRawMany();
    return rows.map((r) => this.mapDespesaRow(r));
  }

  async findRelatorioTitulosDespesas(
    user: JwtPayload,
    query: Record<string, string>,
    incluirItens: boolean,
  ) {
    const qb = this.applyDespesasFiltros(this.despesasBaseQb(user), query);
    qb.orderBy('d.data_compra', 'DESC').addOrderBy('d.id', 'DESC');

    const rows = await qb.getRawMany();
    const despesas = rows.map((r) => this.mapDespesaRow(r));
    const despesaIds = despesas.map((d) => d.id);
    if (despesaIds.length === 0) return { despesas: [], parcelas: [], itens: [] };

    const parcelas = await this.despesasParcelasRepo.find({
      where: { despesaId: In(despesaIds), tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<DespesaParcelaEntity>,
      order: { despesaId: 'ASC', numeroParcela: 'ASC' },
    });

    let itens: DespesaItemEntity[] = [];
    if (incluirItens) {
      itens = await this.despesasItensRepo.find({
        where: { despesaId: In(despesaIds), tenantId: tenantIdOf(user) } as FindOptionsWhere<DespesaItemEntity>,
        order: { despesaId: 'ASC', id: 'ASC' },
      });
    }

    return { despesas, parcelas, itens };
  }

  async findOneDespesa(id: number, user: JwtPayload) {
    const row = await this.despesasBaseQb(user)
      .andWhere('d.id = :id', { id })
      .getRawOne();
    if (!row) throw new NotFoundException('Despesa não encontrada');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parcelas = await this.despesasParcelasRepo.find({
      where: { despesaId: id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
      order: { numeroParcela: 'ASC' },
    });

    const itens = await this.despesasItensRepo.find({
      where: { despesaId: id, tenantId: tenantIdOf(user) } as any,
      order: { id: 'ASC' },
    });

    return { ...this.mapDespesaRow(row), parcelas, itens };
  }

  async createDespesa(body: Record<string, unknown>, user: JwtPayload) {
    const { parcelas: parcelasInput, ...despesaData } = body as {
      parcelas?: Array<Record<string, unknown>>;
      [key: string]: unknown;
    };

    const despesa = this.despesasRepo.create({
      ...(stripProtectedFields(despesaData) as Partial<DespesaEntity>),
      tenantId: tenantIdOf(user),
    });
    const saved = await this.despesasRepo.save(despesa);

    if (Array.isArray(parcelasInput) && parcelasInput.length > 0) {
      const parcelas = parcelasInput.map((p, i) =>
        this.despesasParcelasRepo.create({
          ...(stripProtectedFields(p) as Partial<DespesaParcelaEntity>),
          despesaId: saved.id,
          numeroParcela: (p.numeroParcela as number) ?? i + 1,
          tenantId: tenantIdOf(user),
        }),
      );
      await this.despesasParcelasRepo.save(parcelas);
    }

    return this.findOneDespesa(saved.id, user);
  }

  async updateDespesa(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const despesa = await this.despesasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!despesa) throw new NotFoundException('Despesa não encontrada');

    Object.assign(despesa, stripProtectedFields(body));
    await this.despesasRepo.save(despesa);
    return this.findOneDespesa(id, user);
  }

  async removeDespesa(id: number, user: JwtPayload) {
    const despesa = await this.despesasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!despesa) throw new NotFoundException('Despesa não encontrada');
    if (despesa.status !== 'aberto') {
      throw new BadRequestException('Apenas despesas com status "aberto" podem ser excluídas');
    }
    await this.despesasRepo.softDelete({ id, ...this.tenantWhere(user) });
  }

  findParcelasDespesa(despesaId: number, user: JwtPayload) {
    return this.despesasParcelasRepo.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { despesaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
      order: { numeroParcela: 'ASC' },
    });
  }

  async quitarParcelaDespesa(parcelaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const parcela = await this.despesasParcelasRepo.findOne({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { id: parcelaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');

    parcela.status = 'quitado';
    parcela.dataPagamento = (body.dataPagamento as string) ?? null;
    parcela.valorPago = body.valorPago != null ? Number(body.valorPago) : null;
    parcela.contaId = body.contaId != null ? Number(body.contaId) : parcela.contaId;
    parcela.documento = body.documento != null ? String(body.documento) : parcela.documento;
    await this.despesasParcelasRepo.save(parcela);

    await this.syncStatusDespesa(parcela.despesaId, user);

    return parcela;
  }

  async estornarParcelaDespesa(parcelaId: number, user: JwtPayload) {
    const parcela = await this.despesasParcelasRepo.findOne({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { id: parcelaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');

    parcela.status = 'aberto';
    parcela.dataPagamento = null;
    parcela.valorPago = null;
    await this.despesasParcelasRepo.save(parcela);

    await this.syncStatusDespesa(parcela.despesaId, user);

    return parcela;
  }

  async quitarDespesa(despesaId: number, user: JwtPayload) {
    await this.assertDespesaDoTenant(despesaId, user);
    const parcelasAbertas = await this.despesasParcelasRepo.find({
      where: { despesaId, tenantId: tenantIdOf(user), deletedAt: IsNull(), status: 'aberto' } as FindOptionsWhere<DespesaParcelaEntity>,
    });
    const hoje = new Date().toISOString().slice(0, 10);
    for (const p of parcelasAbertas) {
      p.status = 'quitado';
      p.dataPagamento = hoje;
      p.valorPago = p.valor;
    }
    if (parcelasAbertas.length > 0) await this.despesasParcelasRepo.save(parcelasAbertas);
    await this.despesasRepo.update(despesaId, { status: 'quitado' });
    return this.findOneDespesa(despesaId, user);
  }

  async estornarDespesa(despesaId: number, user: JwtPayload) {
    await this.assertDespesaDoTenant(despesaId, user);
    const parcelasQuitadas = await this.despesasParcelasRepo.find({
      where: { despesaId, tenantId: tenantIdOf(user), deletedAt: IsNull(), status: 'quitado' } as FindOptionsWhere<DespesaParcelaEntity>,
    });
    for (const p of parcelasQuitadas) {
      p.status = 'aberto';
      p.dataPagamento = null;
      p.valorPago = null;
    }
    if (parcelasQuitadas.length > 0) await this.despesasParcelasRepo.save(parcelasQuitadas);
    await this.despesasRepo.update(despesaId, { status: 'aberto' });
    return this.findOneDespesa(despesaId, user);
  }

  private async syncStatusDespesa(despesaId: number, user: JwtPayload) {
    const todasParcelas = await this.despesasParcelasRepo.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { despesaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
    });
    if (todasParcelas.length === 0) return;

    const todasQuitadas = todasParcelas.every((p) => p.status === 'quitado');
    const novoStatus = todasQuitadas ? 'quitado' : 'aberto';

    await this.despesasRepo.update({ id: despesaId, ...this.tenantWhere(user) }, { status: novoStatus });
  }

  // ─── Itens de compra da Despesa ────────────────────────────────────────────

  private async assertDespesaDoTenant(despesaId: number, user: JwtPayload) {
    const despesa = await this.despesasRepo.findOne({
      where: { id: despesaId, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!despesa) throw new NotFoundException('Despesa não encontrada');
    return despesa;
  }

  private async recalcularTotalDespesa(despesaId: number) {
    const itens = await this.despesasItensRepo.find({ where: { despesaId } });
    const total = itens.reduce((s, i) => s + Number(i.valorTotal), 0);
    await this.despesasRepo.update(despesaId, { totalCompra: total });
    return total;
  }

  findItensDespesa(despesaId: number, user: JwtPayload) {
    return this.despesasItensRepo.find({
      where: { despesaId, tenantId: tenantIdOf(user) } as FindOptionsWhere<DespesaItemEntity>,
      order: { id: 'ASC' },
    });
  }

  async createItemDespesa(despesaId: number, body: Record<string, unknown>, user: JwtPayload) {
    await this.assertDespesaDoTenant(despesaId, user);

    const qtd = Number(body.qtd) || 0;
    const valorUnitario = Number(body.valorUnitario) || 0;
    const item = this.despesasItensRepo.create({
      despesaId,
      tenantId: tenantIdOf(user),
      codigo: (body.codigo as string) || null,
      descricao: String(body.descricao ?? ''),
      complemento: (body.complemento as string) || null,
      um: (body.um as string) || 'UN',
      qtd,
      valorUnitario,
      valorTotal: qtd * valorUnitario,
    });
    const saved = await this.despesasItensRepo.save(item);
    await this.recalcularTotalDespesa(despesaId);
    return saved;
  }

  async updateItemDespesa(itemId: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.despesasItensRepo.findOne({
      where: { id: itemId, tenantId: tenantIdOf(user) } as FindOptionsWhere<DespesaItemEntity>,
    });
    if (!item) throw new NotFoundException('Item não encontrado');

    const qtd = Number(body.qtd) || 0;
    const valorUnitario = Number(body.valorUnitario) || 0;
    item.codigo = (body.codigo as string) || null;
    item.descricao = String(body.descricao ?? '');
    item.complemento = (body.complemento as string) || null;
    item.um = (body.um as string) || 'UN';
    item.qtd = qtd;
    item.valorUnitario = valorUnitario;
    item.valorTotal = qtd * valorUnitario;

    const saved = await this.despesasItensRepo.save(item);
    await this.recalcularTotalDespesa(item.despesaId);
    return saved;
  }

  async removeItemDespesa(itemId: number, user: JwtPayload) {
    const item = await this.despesasItensRepo.findOne({
      where: { id: itemId, tenantId: tenantIdOf(user) } as FindOptionsWhere<DespesaItemEntity>,
    });
    if (!item) throw new NotFoundException('Item não encontrado');
    await this.despesasItensRepo.delete(item.id);
    await this.recalcularTotalDespesa(item.despesaId);
  }

  // ─── Fatura / Duplicatas (parcelas) da Despesa ─────────────────────────────

  async gerarParcelasDespesa(despesaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const despesa = await this.assertDespesaDoTenant(despesaId, user);

    const formaPagamentoId = Number(body.formaPagamentoId);
    const primeiroVencimento = body.primeiroVencimento as string;
    if (!formaPagamentoId || !primeiroVencimento) {
      throw new BadRequestException('Forma de pagamento e 1º vencimento são obrigatórios');
    }

    const existentes = await this.despesasParcelasRepo.find({
      where: { despesaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<DespesaParcelaEntity>,
    });
    if (existentes.some((p) => p.status === 'quitado')) {
      throw new BadRequestException(
        'Já existem parcelas quitadas para esta despesa. Estorne-as antes de gerar novas parcelas.',
      );
    }
    if (existentes.length > 0) {
      await this.despesasParcelasRepo.delete(existentes.map((p) => p.id));
    }

    const formaPagamentoRows = await this.despesasRepo.manager.query(
      'SELECT num_parcelas, intervalo_parcelas FROM formas_pagamento WHERE id = $1',
      [formaPagamentoId],
    );
    const formaPagamento = formaPagamentoRows[0];
    if (!formaPagamento) throw new NotFoundException('Forma de pagamento não encontrada');

    const numParcelas = Number(formaPagamento.num_parcelas) || 1;
    const intervaloDias = Number(formaPagamento.intervalo_parcelas) > 0
      ? Number(formaPagamento.intervalo_parcelas)
      : 30;

    const valorTotal = Number(despesa.totalCompra) || 0;
    const valorBase = Math.floor((valorTotal / numParcelas) * 100) / 100;

    const parcelas: DespesaParcelaEntity[] = [];
    for (let i = 0; i < numParcelas; i++) {
      const vencimento = new Date(primeiroVencimento + 'T12:00:00');
      vencimento.setDate(vencimento.getDate() + i * intervaloDias);
      const valor = i === numParcelas - 1
        ? Math.round((valorTotal - valorBase * (numParcelas - 1)) * 100) / 100
        : valorBase;

      parcelas.push(
        this.despesasParcelasRepo.create({
          despesaId,
          tenantId: tenantIdOf(user),
          numeroParcela: i + 1,
          valor,
          vencimento: vencimento.toISOString().slice(0, 10),
          formaPagamentoId,
          status: 'aberto',
        }),
      );
    }
    await this.despesasParcelasRepo.save(parcelas);
    await this.syncStatusDespesa(despesaId, user);

    return this.findParcelasDespesa(despesaId, user);
  }

  async updateParcelaDespesa(parcelaId: number, body: Record<string, unknown>, user: JwtPayload) {
    const parcela = await this.despesasParcelasRepo.findOne({
      where: { id: parcelaId, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<DespesaParcelaEntity>,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');
    if (parcela.status === 'quitado') {
      throw new BadRequestException('Estorne a parcela antes de editar vencimento ou valor.');
    }

    if (body.vencimento !== undefined) parcela.vencimento = body.vencimento as string;
    if (body.valor !== undefined) parcela.valor = Number(body.valor);
    await this.despesasParcelasRepo.save(parcela);

    return parcela;
  }

  // ─── Anexo de documento da Despesa ─────────────────────────────────────────

  async uploadAnexoDespesa(despesaId: number, user: JwtPayload, file: Express.Multer.File) {
    const despesa = await this.assertDespesaDoTenant(despesaId, user);
    if (despesa.anexoPath && existsSync(despesa.anexoPath)) {
      unlinkSync(despesa.anexoPath);
    }
    despesa.anexoNome = file.originalname;
    despesa.anexoPath = file.path;
    despesa.anexoSize = file.size;
    despesa.anexoMime = file.mimetype;
    await this.despesasRepo.save(despesa);
    return this.findOneDespesa(despesaId, user);
  }

  async getAnexoDespesa(despesaId: number, user: JwtPayload) {
    const despesa = await this.assertDespesaDoTenant(despesaId, user);
    if (!despesa.anexoPath) throw new NotFoundException('Nenhum documento anexado');
    return { path: despesa.anexoPath, mime: despesa.anexoMime, nome: despesa.anexoNome };
  }

  async removeAnexoDespesa(despesaId: number, user: JwtPayload) {
    const despesa = await this.assertDespesaDoTenant(despesaId, user);
    if (despesa.anexoPath && existsSync(despesa.anexoPath)) {
      unlinkSync(despesa.anexoPath);
    }
    despesa.anexoNome = null;
    despesa.anexoPath = null;
    despesa.anexoSize = null;
    despesa.anexoMime = null;
    await this.despesasRepo.save(despesa);
  }

  // ─── Rascunhos ───────────────────────────────────────────────────────────────

  async findAllRascunhos(user: JwtPayload, query: Record<string, string>) {
    const qb = this.rascunhosRepo
      .createQueryBuilder('r')
      .leftJoin('pessoas', 'c', 'c.id = r.cliente_id')
      .leftJoin('pessoas', 'f', 'f.id = r.favorecido_id')
      .leftJoin('escritorios', 'e', 'e.id = r.escritorio_id')
      .leftJoin('formas_pagamento', 'fp', 'fp.id = r.forma_pagamento_id')
      .leftJoin('tabelas_itens', 'cc', 'cc.id = r.centro_custo_id')
      .select([
        'r.id AS id',
        'r.data::text AS data',
        'r.data_vencimento::text AS "dataVencimento"',
        'r.data_fechamento::text AS "dataFechamento"',
        'r.valor_total AS "valorTotal"',
        'r.situacao AS situacao',
        'r.observacoes AS observacoes',
        'r.processo AS processo',
        'r.cliente_id AS "clienteId"',
        'r.favorecido_id AS "favorecidoId"',
        'r.escritorio_id AS "escritorioId"',
        'r.forma_pagamento_id AS "formaPagamentoId"',
        'r.centro_custo_id AS "centroCustoId"',
        'c.nome AS cliente',
        'f.nome AS favorecido',
        'e.escritorio AS escritorio',
        'fp.descricao AS "formaPagamento"',
        'cc.descricao AS "centroCustos"',
      ])
      .where('r.tenant_id = :tenantId', { tenantId: tenantIdOf(user) })
      .andWhere('r.deleted_at IS NULL');

    if (query.situacao) qb.andWhere('r.situacao = :situacao', { situacao: query.situacao });
    if (query.clienteId) qb.andWhere('r.cliente_id = :clienteId', { clienteId: Number(query.clienteId) });
    if (query.processo) qb.andWhere('r.processo ILIKE :processo', { processo: `%${query.processo}%` });
    if (query.periodoDe) qb.andWhere('r.data >= :periodoDe', { periodoDe: query.periodoDe });
    if (query.periodoAte) qb.andWhere('r.data <= :periodoAte', { periodoAte: query.periodoAte });
    if (query.vencimentoDe) qb.andWhere('r.data_vencimento >= :vencimentoDe', { vencimentoDe: query.vencimentoDe });
    if (query.vencimentoAte) qb.andWhere('r.data_vencimento <= :vencimentoAte', { vencimentoAte: query.vencimentoAte });
    if (query.fechamentoDe) qb.andWhere('r.data_fechamento >= :fechamentoDe', { fechamentoDe: query.fechamentoDe });
    if (query.fechamentoAte) qb.andWhere('r.data_fechamento <= :fechamentoAte', { fechamentoAte: query.fechamentoAte });

    qb.orderBy('r.data', 'DESC').addOrderBy('r.id', 'DESC');

    const rows = await qb.getRawMany();
    return rows.map((r) => ({ ...r, valorTotal: r.valorTotal != null ? Number(r.valorTotal) : 0 }));
  }

  async findOneRascunho(id: number, user: JwtPayload) {
    const item = await this.rascunhosRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!item) throw new NotFoundException('Rascunho não encontrado');
    return item;
  }

  createRascunho(body: Record<string, unknown>, user: JwtPayload) {
    const item = this.rascunhosRepo.create({
      ...(stripProtectedFields(body) as Partial<RascunhoEntity>),
      tenantId: tenantIdOf(user),
    });
    return this.rascunhosRepo.save(item);
  }

  async updateRascunho(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.findOneRascunho(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.rascunhosRepo.save(item);
  }

  async removeRascunho(id: number, user: JwtPayload) {
    const item = await this.findOneRascunho(id, user);
    await this.rascunhosRepo.softDelete({ id: item.id, ...this.tenantWhere(user) });
  }

  // ─── Itens do Rascunho ─────────────────────────────────────────────────────

  private async recalcularTotalRascunho(rascunhoId: number) {
    const itens = await this.rascunhosItensRepo.find({ where: { rascunhoId } });
    const total = itens.reduce((s, i) => s + Number(i.valorTotal), 0);
    await this.rascunhosRepo.update(rascunhoId, { valorTotal: total });
    return total;
  }

  async findItensRascunho(rascunhoId: number, user: JwtPayload) {
    await this.findOneRascunho(rascunhoId, user);
    return this.rascunhosItensRepo.find({ where: { rascunhoId }, order: { id: 'ASC' } });
  }

  async createItemRascunho(rascunhoId: number, body: Record<string, unknown>, user: JwtPayload) {
    await this.findOneRascunho(rascunhoId, user);
    const qtd = Number(body.qtd) || 0;
    const valorUnitario = Number(body.valorUnitario) || 0;
    const item = this.rascunhosItensRepo.create({
      rascunhoId,
      tenantId: tenantIdOf(user),
      codigo: (body.codigo as string) || null,
      descricao: body.descricao as string,
      complemento: (body.complemento as string) || null,
      um: (body.um as string) || 'UN',
      qtd,
      valorUnitario,
      valorTotal: qtd * valorUnitario,
    });
    const salvo = await this.rascunhosItensRepo.save(item);
    await this.recalcularTotalRascunho(rascunhoId);
    return salvo;
  }

  async updateItemRascunho(itemId: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.rascunhosItensRepo.findOne({ where: { id: itemId, tenantId: tenantIdOf(user) } as FindOptionsWhere<RascunhoItemEntity> });
    if (!item) throw new NotFoundException('Item não encontrado');
    if (body.codigo !== undefined) item.codigo = (body.codigo as string) || null;
    if (body.descricao !== undefined) item.descricao = body.descricao as string;
    if (body.complemento !== undefined) item.complemento = (body.complemento as string) || null;
    if (body.um !== undefined) item.um = (body.um as string) || 'UN';
    if (body.qtd !== undefined) item.qtd = Number(body.qtd) || 0;
    if (body.valorUnitario !== undefined) item.valorUnitario = Number(body.valorUnitario) || 0;
    item.valorTotal = Number(item.qtd) * Number(item.valorUnitario);
    const salvo = await this.rascunhosItensRepo.save(item);
    await this.recalcularTotalRascunho(item.rascunhoId);
    return salvo;
  }

  async removeItemRascunho(itemId: number, user: JwtPayload) {
    const item = await this.rascunhosItensRepo.findOne({ where: { id: itemId, tenantId: tenantIdOf(user) } as FindOptionsWhere<RascunhoItemEntity> });
    if (!item) throw new NotFoundException('Item não encontrado');
    await this.rascunhosItensRepo.delete(item.id);
    await this.recalcularTotalRascunho(item.rascunhoId);
  }

  // ─── Parcelas do Rascunho ────────────────────────────────────────────────────

  async findParcelasRascunho(rascunhoId: number, user: JwtPayload) {
    await this.findOneRascunho(rascunhoId, user);
    return this.rascunhosParcelasRepo.find({
      where: { rascunhoId, deletedAt: IsNull() } as FindOptionsWhere<RascunhoParcelaEntity>,
      order: { numeroParcela: 'ASC' },
    });
  }

  async gerarParcelasRascunho(rascunhoId: number, body: Record<string, unknown>, user: JwtPayload) {
    await this.findOneRascunho(rascunhoId, user);

    const primeiroVencimento = body.primeiroVencimento as string;
    const qtdParcelas = Number(body.qtdParcelas) || 0;
    const valorTotal = Number(body.valorTotal) || 0;
    if (!primeiroVencimento || qtdParcelas < 1) {
      throw new BadRequestException('1º vencimento e quantidade de parcelas são obrigatórios');
    }

    const existentes = await this.rascunhosParcelasRepo.find({
      where: { rascunhoId, deletedAt: IsNull() } as FindOptionsWhere<RascunhoParcelaEntity>,
    });
    if (existentes.length > 0) {
      await this.rascunhosParcelasRepo.softDelete(existentes.map((p) => p.id));
    }

    const valorBase = Math.floor((valorTotal / qtdParcelas) * 100) / 100;
    const parcelas: RascunhoParcelaEntity[] = [];
    for (let i = 0; i < qtdParcelas; i++) {
      const vencimento = new Date(primeiroVencimento + 'T12:00:00');
      vencimento.setDate(vencimento.getDate() + i * 30);
      const valor =
        i === qtdParcelas - 1
          ? Math.round((valorTotal - valorBase * (qtdParcelas - 1)) * 100) / 100
          : valorBase;
      parcelas.push(
        this.rascunhosParcelasRepo.create({
          rascunhoId,
          tenantId: tenantIdOf(user),
          numeroParcela: i + 1,
          valor,
          vencimento: vencimento.toISOString().slice(0, 10),
        }),
      );
    }
    await this.rascunhosParcelasRepo.save(parcelas);
    return this.findParcelasRascunho(rascunhoId, user);
  }

  async updateParcelaRascunho(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const parcela = await this.rascunhosParcelasRepo.findOne({
      where: { id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<RascunhoParcelaEntity>,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');
    if (body.vencimento !== undefined) parcela.vencimento = body.vencimento as string;
    if (body.valor !== undefined) parcela.valor = Number(body.valor) || 0;
    return this.rascunhosParcelasRepo.save(parcela);
  }

  async removeParcelaRascunho(id: number, user: JwtPayload) {
    const parcela = await this.rascunhosParcelasRepo.findOne({
      where: { id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<RascunhoParcelaEntity>,
    });
    if (!parcela) throw new NotFoundException('Parcela não encontrada');
    await this.rascunhosParcelasRepo.softDelete(parcela.id);
  }

  // ─── Contratos ───────────────────────────────────────────────────────────────

  findAllContratos(user: JwtPayload, query: Record<string, string>) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { ...this.tenantWhere(user), deletedAt: IsNull() };
    if (query.status) where.status = query.status;
    if (query.cliente_id) where.clienteId = Number(query.cliente_id);
    return this.contratosRepo.find({ where, order: { id: 'DESC' } });
  }

  async findOneContrato(id: number, user: JwtPayload) {
    const item = await this.contratosRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!item) throw new NotFoundException('Contrato não encontrado');
    return item;
  }

  createContrato(body: Record<string, unknown>, user: JwtPayload) {
    const item = this.contratosRepo.create({
      ...(stripProtectedFields(body) as Partial<ContratoFinanceiroEntity>),
      tenantId: tenantIdOf(user),
    });
    return this.contratosRepo.save(item);
  }

  async updateContrato(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.findOneContrato(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.contratosRepo.save(item);
  }

  async removeContrato(id: number, user: JwtPayload) {
    const item = await this.findOneContrato(id, user);
    await this.contratosRepo.softDelete({ id: item.id, ...this.tenantWhere(user) });
  }

  // ─── Títulos de Cobrança ────────────────────────────────────────────────────

  async findAllTitulos(user: JwtPayload, query: Record<string, string>) {
    const qb = this.titulosCobrancaRepo
      .createQueryBuilder('t')
      .leftJoin('pessoas', 'p', 'p.id = t.cliente_id')
      .select([
        't.id AS id',
        't.numero AS numero',
        't.data::text AS data',
        't.valor AS valor',
        't.status AS status',
        't.contrato_id AS "contratoId"',
        'p.nome AS cliente',
      ])
      .where('t.tenant_id = :tenantId', { tenantId: tenantIdOf(user) })
      .andWhere('t.deleted_at IS NULL');

    if (query.clienteId) qb.andWhere('t.cliente_id = :clienteId', { clienteId: Number(query.clienteId) });
    if (query.escritorioId) qb.andWhere('t.escritorio_id = :escritorioId', { escritorioId: Number(query.escritorioId) });
    if (query.tipoCobrancaId) qb.andWhere('t.tipo_cobranca_id = :tipoCobrancaId', { tipoCobrancaId: Number(query.tipoCobrancaId) });
    if (query.serieNfeId) qb.andWhere('t.serie_nfe_id = :serieNfeId', { serieNfeId: Number(query.serieNfeId) });
    if (query.centroCustoId) qb.andWhere('t.centro_custo_id = :centroCustoId', { centroCustoId: Number(query.centroCustoId) });
    if (query.formaPagamentoId) qb.andWhere('t.forma_pagamento_id = :formaPagamentoId', { formaPagamentoId: Number(query.formaPagamentoId) });

    qb.orderBy('t.data', 'DESC').addOrderBy('t.id', 'DESC');

    const rows = await qb.getRawMany();
    return rows.map((r) => ({
      id: r.id as number,
      numero: r.numero as string | null,
      data: r.data as string,
      valor: Number(r.valor),
      status: r.status as string,
      contratoId: r.contratoId as number | null,
      cliente: (r.cliente as string | null) ?? '—',
    }));
  }

  async gerarFaturas(body: Record<string, unknown>, user: JwtPayload) {
    const clienteId = body.clienteId ? Number(body.clienteId) : null;
    const escritorioId = body.escritorioId ? Number(body.escritorioId) : null;
    const tipoCobrancaId = body.tipoCobrancaId ? Number(body.tipoCobrancaId) : null;
    const serieNfeId = body.serieNfeId ? Number(body.serieNfeId) : null;
    const centroCustoId = body.centroCustoId ? Number(body.centroCustoId) : null;
    const formaPagamentoId = body.formaPagamentoId ? Number(body.formaPagamentoId) : null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { ...this.tenantWhere(user), deletedAt: IsNull(), status: 'ativo' };
    if (clienteId) where.clienteId = clienteId;
    if (escritorioId) where.escritorioId = escritorioId;

    const contratos = await this.contratosRepo.find({ where });
    if (contratos.length === 0) return { total: 0 };

    const hoje = new Date().toISOString().slice(0, 10);
    const titulos = contratos.map((c) =>
      this.titulosCobrancaRepo.create({
        tenantId: tenantIdOf(user),
        contratoId: c.id,
        clienteId: c.clienteId,
        escritorioId: c.escritorioId,
        tipoCobrancaId,
        serieNfeId,
        centroCustoId,
        formaPagamentoId,
        data: hoje,
        valor: c.valor,
        status: 'aberto',
      }),
    );
    const saved = await this.titulosCobrancaRepo.save(titulos);
    for (const t of saved) t.numero = `FAT-${String(t.id).padStart(6, '0')}`;
    await this.titulosCobrancaRepo.save(saved);

    return { total: saved.length };
  }

  // ─── Configuração de Numeração de Propostas ────────────────────────────────

  async getConfigProposta(user: JwtPayload) {
    let config = await this.configPropostasRepo.findOne({
      where: { ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!config) {
      config = this.configPropostasRepo.create({ tenantId: tenantIdOf(user) });
      config = await this.configPropostasRepo.save(config);
    }
    return config;
  }

  async saveConfigProposta(body: Record<string, unknown>, user: JwtPayload) {
    const config = await this.getConfigProposta(user);
    if (body.numeroAtual !== undefined) config.numeroAtual = String(body.numeroAtual);
    if (body.formatoNumeracao !== undefined) config.formatoNumeracao = String(body.formatoNumeracao);
    return this.configPropostasRepo.save(config);
  }

  // ─── Propostas ──────────────────────────────────────────────────────────────

  async findAllPropostas(user: JwtPayload, query: Record<string, string>) {
    const qb = this.propostasRepo
      .createQueryBuilder('pr')
      .leftJoin('pessoas', 'p', 'p.id = pr.cliente_id')
      .select([
        'pr.id AS id',
        'pr.numero AS numero',
        'pr.data::text AS data',
        'pr.encaminhamento AS encaminhamento',
        'pr.status AS status',
        'pr.motivo_rejeicao AS "motivoRejeicao"',
        'pr.valor_total AS "valorTotal"',
        'p.nome AS cliente',
      ])
      .where('pr.tenant_id = :tenantId', { tenantId: tenantIdOf(user) })
      .andWhere('pr.deleted_at IS NULL');

    if (query.search) {
      qb.andWhere('(p.nome ILIKE :search OR pr.numero ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    qb.orderBy('pr.data', 'DESC').addOrderBy('pr.id', 'DESC');

    const rows = await qb.getRawMany();
    return rows.map((r) => ({
      id: r.id as number,
      numero: r.numero as string | null,
      data: r.data as string,
      cliente: (r.cliente as string | null) ?? '—',
      encaminhamento: r.encaminhamento as string | null,
      status: r.status as string,
      motivoRejeicao: r.motivoRejeicao as string | null,
      valorTotal: Number(r.valorTotal),
    }));
  }

  private montarItensProposta(body: Record<string, unknown>) {
    const itensProposta = Array.isArray(body.itensProposta) ? body.itensProposta : [];
    const itensImplantacao = Array.isArray(body.itensImplantacao) ? body.itensImplantacao : [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const toItem = (i: any, tipo: string) => ({
      tipo,
      item: String(i.item ?? ''),
      qtd: Number(i.qtd) || 0,
      valor: Number(i.valor) || 0,
      desconto: Number(i.desconto) || 0,
    });

    return [
      ...itensProposta.map((i) => toItem(i, 'proposta')),
      ...itensImplantacao.map((i) => toItem(i, 'implantacao')),
    ];
  }

  async createProposta(body: Record<string, unknown>, user: JwtPayload) {
    const clienteId = body.clienteId ? Number(body.clienteId) : null;
    if (!clienteId) {
      throw new BadRequestException('Selecione o cliente da proposta');
    }

    const todosItens = this.montarItensProposta(body);
    const valorTotal = todosItens.reduce(
      (acc, i) => acc + i.qtd * i.valor - i.desconto,
      0,
    );

    const proposta = await this.propostasRepo.save(
      this.propostasRepo.create({
        tenantId: tenantIdOf(user),
        numero: body.numero ? String(body.numero) : null,
        data: String(body.data ?? new Date().toISOString().slice(0, 10)),
        clienteId,
        encaminhamento: body.encaminhamento ? String(body.encaminhamento) : null,
        observacoes: body.observacoes ? String(body.observacoes) : null,
        logo: body.logo ? String(body.logo) : null,
        status: 'rascunho',
        valorTotal,
      }),
    );

    if (todosItens.length > 0) {
      await this.propostaItensRepo.save(
        todosItens.map((i) =>
          this.propostaItensRepo.create({
            tenantId: tenantIdOf(user),
            propostaId: proposta.id,
            ...i,
          }),
        ),
      );
    }

    // avança a numeração para a próxima proposta
    const config = await this.getConfigProposta(user);
    const proximo = (parseInt(config.numeroAtual, 10) || 0) + 1;
    config.numeroAtual = String(proximo);
    await this.configPropostasRepo.save(config);

    return proposta;
  }

  async findOneProposta(id: number, user: JwtPayload) {
    const proposta = await this.propostasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!proposta) throw new NotFoundException('Proposta não encontrada');
    return proposta;
  }

  async findOnePropostaComItens(id: number, user: JwtPayload) {
    const proposta = await this.findOneProposta(id, user);
    const itens = await this.propostaItensRepo.find({
      where: { propostaId: proposta.id },
      order: { id: 'ASC' },
    });

    let cliente: string | null = null;
    if (proposta.clienteId) {
      const qb = this.propostasRepo.manager
        .createQueryBuilder()
        .select('p.nome', 'nome')
        .from('pessoas', 'p')
        .where('p.id = :id', { id: proposta.clienteId });
      const row = await qb.getRawOne();
      cliente = row?.nome ?? null;
    }

    return {
      ...proposta,
      cliente,
      itensProposta: itens.filter((i) => i.tipo === 'proposta'),
      itensImplantacao: itens.filter((i) => i.tipo === 'implantacao'),
    };
  }

  async updateProposta(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const proposta = await this.findOneProposta(id, user);

    const clienteId = body.clienteId ? Number(body.clienteId) : proposta.clienteId;
    const todosItens = this.montarItensProposta(body);
    const valorTotal = todosItens.reduce(
      (acc, i) => acc + i.qtd * i.valor - i.desconto,
      0,
    );

    proposta.clienteId = clienteId;
    if (body.numero !== undefined) proposta.numero = body.numero ? String(body.numero) : null;
    if (body.data !== undefined) proposta.data = String(body.data);
    if (body.encaminhamento !== undefined) proposta.encaminhamento = body.encaminhamento ? String(body.encaminhamento) : null;
    if (body.observacoes !== undefined) proposta.observacoes = body.observacoes ? String(body.observacoes) : null;
    if (body.logo !== undefined) proposta.logo = body.logo ? String(body.logo) : null;
    proposta.valorTotal = valorTotal;
    await this.propostasRepo.save(proposta);

    await this.propostaItensRepo.delete({ propostaId: proposta.id });
    if (todosItens.length > 0) {
      await this.propostaItensRepo.save(
        todosItens.map((i) =>
          this.propostaItensRepo.create({
            tenantId: tenantIdOf(user),
            propostaId: proposta.id,
            ...i,
          }),
        ),
      );
    }

    return proposta;
  }

  async updatePropostaStatus(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const proposta = await this.findOneProposta(id, user);
    const status = String(body.status ?? '');
    if (!['aprovada', 'rejeitada', 'enviada', 'rascunho'].includes(status)) {
      throw new BadRequestException('Situação inválida');
    }
    proposta.status = status;
    proposta.motivoRejeicao = status === 'rejeitada' ? String(body.motivoRejeicao ?? '') || null : null;
    return this.propostasRepo.save(proposta);
  }

  async removeProposta(id: number, user: JwtPayload) {
    const proposta = await this.findOneProposta(id, user);
    await this.propostasRepo.softDelete(proposta.id);
  }

  // ─── Configuração de Boletos ───────────────────────────────────────────────────

  findAllConfigBoletos(user: JwtPayload) {
    return this.configBoletosRepo.find({
      where: { ...this.tenantWhere(user), deletedAt: IsNull() },
      order: { id: 'DESC' },
    });
  }

  async findOneConfigBoleto(id: number, user: JwtPayload) {
    const item = await this.configBoletosRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!item) throw new NotFoundException('Configuração de boleto não encontrada');
    return item;
  }

  createConfigBoleto(body: Record<string, unknown>, user: JwtPayload) {
    const item = this.configBoletosRepo.create({
      ...(stripProtectedFields(body) as Partial<ConfigBoletoEntity>),
      tenantId: tenantIdOf(user),
    });
    return this.configBoletosRepo.save(item);
  }

  async updateConfigBoleto(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.findOneConfigBoleto(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.configBoletosRepo.save(item);
  }

  async removeConfigBoleto(id: number, user: JwtPayload) {
    const item = await this.findOneConfigBoleto(id, user);
    await this.configBoletosRepo.softDelete(item.id);
  }

  // ─── Boletos ────────────────────────────────────────────────────────────────

  findAllBoletos(user: JwtPayload) {
    return this.boletosRepo.find({
      where: { ...this.tenantWhere(user), deletedAt: IsNull() },
      order: { id: 'DESC' },
    });
  }

  async findOneBoleto(id: number, user: JwtPayload) {
    const item = await this.boletosRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!item) throw new NotFoundException('Boleto não encontrado');
    return item;
  }

  createBoleto(body: Record<string, unknown>, user: JwtPayload) {
    const item = this.boletosRepo.create({
      ...(stripProtectedFields(body) as Partial<BoletoEntity>),
      tenantId: tenantIdOf(user),
      dataEmissao:
        (body.dataEmissao as string) ??
        new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }),
    });
    return this.boletosRepo.save(item);
  }

  async updateBoleto(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.findOneBoleto(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.boletosRepo.save(item);
  }

  async removeBoleto(id: number, user: JwtPayload) {
    const item = await this.findOneBoleto(id, user);
    await this.boletosRepo.softDelete(item.id);
  }

  // ─── Configuração de Comissões ─────────────────────────────────────────────────

  findAllConfigComissoes(user: JwtPayload) {
    return this.configComissoesRepo.find({
      where: { ...this.tenantWhere(user), deletedAt: IsNull() },
      order: { id: 'DESC' },
    });
  }

  async findOneConfigComissao(id: number, user: JwtPayload) {
    const item = await this.configComissoesRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!item) throw new NotFoundException('Configuração de comissão não encontrada');
    return item;
  }

  createConfigComissao(body: Record<string, unknown>, user: JwtPayload) {
    const item = this.configComissoesRepo.create({
      ...(stripProtectedFields(body) as Partial<ConfigComissaoEntity>),
      tenantId: tenantIdOf(user),
    });
    return this.configComissoesRepo.save(item);
  }

  async updateConfigComissao(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const item = await this.findOneConfigComissao(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.configComissoesRepo.save(item);
  }

  async removeConfigComissao(id: number, user: JwtPayload) {
    const item = await this.findOneConfigComissao(id, user);
    await this.configComissoesRepo.softDelete(item.id);
  }

  // ─── Conciliação Bancária ───────────────────────────────────────────────────
  // A importação do arquivo OFX é independente de conta cadastrada — só quando
  // o usuário escolhe uma conta é que o sistema compara (concilia) o extrato
  // importado com os lançamentos já existentes naquela conta.

  async importarExtratoOfx(contaId: number | null, conteudo: string, user: JwtPayload) {
    const { banco, agencia, conta, transacoes } = parseOfx(conteudo);

    // Cada nova importação substitui a anterior — a tela mostra sempre só
    // o extrato do último arquivo importado, sem acumular importações antigas.
    await this.limparExtratoBancario(user);

    const itens = transacoes.map((t) =>
      this.extratoBancarioRepo.create({
        contaId,
        tenantId: tenantIdOf(user),
        data: t.data,
        descricao: t.descricao,
        valor: t.valor,
        fitid: t.fitid,
        numeroDocumento: t.numeroDocumento,
      }),
    );
    await this.extratoBancarioRepo.save(itens);

    return {
      contaId,
      banco,
      agencia,
      conta,
      totalTransacoes: transacoes.length,
      totalImportado: itens.length,
    };
  }

  findExtratoBancario(contaId: number | null, conciliado: string | undefined, user: JwtPayload) {
    const where: Record<string, unknown> = {
      ...this.tenantWhere(user),
      deletedAt: IsNull(),
    };
    if (contaId != null) where.contaId = contaId;
    if (conciliado === 'true') where.conciliado = true;
    if (conciliado === 'false') where.conciliado = false;
    return this.extratoBancarioRepo.find({ where, order: { data: 'DESC' } });
  }

  private async buscarLancamentosSistema(contaId: number, user: JwtPayload) {
    const tenantId = tenantIdOf(user);

    const receitasQb = this.receitasParcelasRepo
      .createQueryBuilder('rp')
      .innerJoin('fin_receitas', 'r', 'r.id = rp.receita_id')
      .select([
        'COALESCE(rp.data_recebimento, rp.vencimento)::text AS data',
        "COALESCE(r.numero_documento, 'Receita #' || rp.receita_id) AS descricao",
        'COALESCE(rp.valor_recebido, rp.valor) AS valor',
      ])
      .where('rp.conta_id = :contaId', { contaId })
      .andWhere('rp.tenant_id = :tenantId', { tenantId })
      .andWhere('rp.deleted_at IS NULL')
      .andWhere("rp.status != 'estornado'");

    const despesasQb = this.despesasParcelasRepo
      .createQueryBuilder('dp')
      .innerJoin('fin_despesas', 'd', 'd.id = dp.despesa_id')
      .select([
        'COALESCE(dp.data_pagamento, dp.vencimento)::text AS data',
        "COALESCE(d.numero_documento, 'Despesa #' || dp.despesa_id) AS descricao",
        '-COALESCE(dp.valor_pago, dp.valor) AS valor',
      ])
      .where('dp.conta_id = :contaId', { contaId })
      .andWhere('dp.tenant_id = :tenantId', { tenantId })
      .andWhere('dp.deleted_at IS NULL')
      .andWhere("dp.status != 'estornado'");

    const [receitas, despesas] = await Promise.all([
      receitasQb.getRawMany(),
      despesasQb.getRawMany(),
    ]);

    return [...receitas, ...despesas].map((r) => ({
      data: r.data,
      descricao: r.descricao,
      valor: Number(r.valor),
    }));
  }

  async findLancamentosConciliacao(contaId: number, user: JwtPayload) {
    const lancamentos = await this.buscarLancamentosSistema(contaId, user);
    return lancamentos.sort((a, b) => (a.data < b.data ? 1 : -1));
  }

  // ─── Consulta de Contas (extrato / movimentação) ───────────────────────────

  async findMovimentacaoConta(
    contaId: number,
    periodoDe: string | undefined,
    periodoAte: string | undefined,
    tipo: string | undefined,
    user: JwtPayload,
  ) {
    const tenantId = tenantIdOf(user);

    const receitasQb = this.receitasParcelasRepo
      .createQueryBuilder('rp')
      .innerJoin('fin_receitas', 'r', 'r.id = rp.receita_id')
      .select([
        `'R' || rp.id AS id`,
        'COALESCE(rp.data_recebimento, rp.vencimento)::text AS data',
        'COALESCE(rp.valor_recebido, rp.valor) AS valor',
        "COALESCE(r.numero_documento, 'Receita #' || rp.receita_id) AS historico",
        'r.observacoes AS detalhamento',
      ])
      .where('rp.conta_id = :contaId', { contaId })
      .andWhere('rp.tenant_id = :tenantId', { tenantId })
      .andWhere('rp.deleted_at IS NULL')
      .andWhere("rp.status != 'estornado'");

    const despesasQb = this.despesasParcelasRepo
      .createQueryBuilder('dp')
      .innerJoin('fin_despesas', 'd', 'd.id = dp.despesa_id')
      .select([
        `'D' || dp.id AS id`,
        'COALESCE(dp.data_pagamento, dp.vencimento)::text AS data',
        '-COALESCE(dp.valor_pago, dp.valor) AS valor',
        "COALESCE(d.numero_documento, 'Despesa #' || dp.despesa_id) AS historico",
        'd.observacoes AS detalhamento',
      ])
      .where('dp.conta_id = :contaId', { contaId })
      .andWhere('dp.tenant_id = :tenantId', { tenantId })
      .andWhere('dp.deleted_at IS NULL')
      .andWhere("dp.status != 'estornado'");

    if (periodoDe) {
      receitasQb.andWhere('COALESCE(rp.data_recebimento, rp.vencimento) >= :periodoDe', { periodoDe });
      despesasQb.andWhere('COALESCE(dp.data_pagamento, dp.vencimento) >= :periodoDe', { periodoDe });
    }
    if (periodoAte) {
      receitasQb.andWhere('COALESCE(rp.data_recebimento, rp.vencimento) <= :periodoAte', { periodoAte });
      despesasQb.andWhere('COALESCE(dp.data_pagamento, dp.vencimento) <= :periodoAte', { periodoAte });
    }

    // 'transferencia' não tem fonte de dados própria ainda — nenhum lançamento é classificado assim hoje.
    let receitas: Record<string, unknown>[] = [];
    let despesas: Record<string, unknown>[] = [];
    if (tipo === 'debito') {
      despesas = await despesasQb.getRawMany();
    } else if (tipo === 'credito') {
      receitas = await receitasQb.getRawMany();
    } else if (!tipo || tipo === 'todos') {
      [receitas, despesas] = await Promise.all([receitasQb.getRawMany(), despesasQb.getRawMany()]);
    }

    return [...receitas, ...despesas]
      .map((r) => ({
        id: r.id as string,
        data: r.data as string,
        valor: Number(r.valor),
        historico: r.historico as string,
        detalhamento: (r.detalhamento as string | null) ?? null,
      }))
      .sort((a, b) => (a.data < b.data ? 1 : -1));
  }

  async createMovimentacaoConta(body: Record<string, unknown>, user: JwtPayload) {
    const contaId = Number(body.contaId);
    const data = body.data as string;
    const tipo = body.tipo as string;
    const valor = Number(body.valor);
    const detalhamento = (body.detalhamento as string) || null;

    if (!contaId) throw new BadRequestException('Selecione a conta movimento');
    if (!data) throw new BadRequestException('Informe a data');
    if (!['credito', 'debito', 'transferencia'].includes(tipo)) {
      throw new BadRequestException('Selecione o tipo de lançamento');
    }
    if (!valor || valor <= 0) throw new BadRequestException('Informe um valor válido');

    if (tipo === 'transferencia') {
      const contaOrigemId = Number(body.contaOrigemId);
      if (!contaOrigemId) throw new BadRequestException('Selecione a conta origem');
      if (contaOrigemId === contaId) throw new BadRequestException('A conta origem deve ser diferente da conta movimento');

      // Entrada na conta movimento (destino) e saída na conta origem.
      await this.createReceita(
        {
          data,
          totalLiquido: valor,
          status: 'pago',
          observacoes: detalhamento,
          parcelas: [
            { valor, vencimento: data, dataRecebimento: data, valorRecebido: valor, contaId, status: 'pago' },
          ],
        },
        user,
      );
      await this.createDespesa(
        {
          dataCompra: data,
          totalCompra: valor,
          status: 'pago',
          observacoes: detalhamento,
          parcelas: [
            { valor, vencimento: data, dataPagamento: data, valorPago: valor, contaId: contaOrigemId, status: 'pago' },
          ],
        },
        user,
      );
    } else if (tipo === 'credito') {
      await this.createReceita(
        {
          data,
          totalLiquido: valor,
          status: 'pago',
          observacoes: detalhamento,
          parcelas: [
            { valor, vencimento: data, dataRecebimento: data, valorRecebido: valor, contaId, status: 'pago' },
          ],
        },
        user,
      );
    } else {
      await this.createDespesa(
        {
          dataCompra: data,
          totalCompra: valor,
          status: 'pago',
          observacoes: detalhamento,
          parcelas: [
            { valor, vencimento: data, dataPagamento: data, valorPago: valor, contaId, status: 'pago' },
          ],
        },
        user,
      );
    }

    return { success: true };
  }

  async conciliarExtrato(contaId: number, user: JwtPayload) {
    const extratoPendente = await this.extratoBancarioRepo.find({
      where: { ...this.tenantWhere(user), deletedAt: IsNull(), conciliado: false },
    });
    const lancamentos = await this.buscarLancamentosSistema(contaId, user);

    let conciliados = 0;
    const pendentes: ExtratoBancarioEntity[] = [];

    for (const linha of extratoPendente) {
      const encontrado = lancamentos.find(
        (l) => l.data === linha.data && Math.abs(l.valor - Number(linha.valor)) < 0.01,
      );
      if (encontrado) {
        linha.conciliado = true;
        await this.extratoBancarioRepo.save(linha);
        conciliados++;
      } else {
        pendentes.push(linha);
      }
    }

    return { conciliados, pendentes };
  }

  async registrarLancamentoDeExtrato(extratoId: number, contaId: number, user: JwtPayload) {
    const linha = await this.extratoBancarioRepo.findOne({
      where: { id: extratoId, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!linha) throw new NotFoundException('Lançamento do extrato não encontrado');

    const valorAbs = Math.abs(Number(linha.valor));

    if (Number(linha.valor) >= 0) {
      await this.createReceita(
        {
          data: linha.data,
          totalLiquido: valorAbs,
          status: 'pago',
          observacoes: linha.descricao,
          parcelas: [
            {
              valor: valorAbs,
              vencimento: linha.data,
              dataRecebimento: linha.data,
              valorRecebido: valorAbs,
              contaId,
              status: 'pago',
            },
          ],
        },
        user,
      );
    } else {
      await this.createDespesa(
        {
          dataCompra: linha.data,
          totalCompra: valorAbs,
          status: 'pago',
          observacoes: linha.descricao,
          parcelas: [
            {
              valor: valorAbs,
              vencimento: linha.data,
              dataPagamento: linha.data,
              valorPago: valorAbs,
              contaId,
              status: 'pago',
            },
          ],
        },
        user,
      );
    }

    linha.conciliado = true;
    await this.extratoBancarioRepo.save(linha);

    return { success: true };
  }

  async limparExtratoBancario(user: JwtPayload) {
    const itens = await this.extratoBancarioRepo.find({
      where: { ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (itens.length === 0) return { total: 0 };
    await this.extratoBancarioRepo.softDelete(itens.map((i) => i.id));
    return { total: itens.length };
  }

  // ─── Relatórios ──────────────────────────────────────────────────────────────

  async getFluxoCaixa(user: JwtPayload, query: Record<string, string>) {
    const tenantId = tenantIdOf(user);
    const periodoInicio = query.periodo_de ?? null;
    const periodoFim = query.periodo_ate ?? null;
    const escritorioId = query.escritorio_id ? Number(query.escritorio_id) : null;
    const grupoEconomicoId = query.grupo_economico_id ? Number(query.grupo_economico_id) : null;

    const receitasQb = this.receitasParcelasRepo
      .createQueryBuilder('rp')
      .innerJoin('fin_receitas', 'r', 'r.id = rp.receita_id')
      .select([
        `date_trunc('month', rp.vencimento::timestamp)::text AS mes`,
        `SUM(COALESCE(rp.valor_recebido, rp.valor)) AS total_receitas`,
        `0::numeric AS total_despesas`,
      ])
      .where('rp.tenant_id = :tenantId', { tenantId })
      .andWhere('rp.deleted_at IS NULL')
      .andWhere("rp.status != 'estornado'");

    if (periodoInicio) receitasQb.andWhere('rp.vencimento >= :periodoInicio', { periodoInicio });
    if (periodoFim) receitasQb.andWhere('rp.vencimento <= :periodoFim', { periodoFim });
    if (escritorioId) receitasQb.andWhere('r.escritorio_id = :escritorioId', { escritorioId });
    if (grupoEconomicoId) {
      receitasQb
        .innerJoin('escritorios', 'esc_r', 'esc_r.id = r.escritorio_id')
        .innerJoin(
          'grupo_economico_integrantes',
          'gei_r',
          'gei_r.empresa_id = esc_r.empresa_id AND gei_r.grupo_economico_id = :grupoEconomicoId',
          { grupoEconomicoId },
        );
    }

    receitasQb.groupBy(`date_trunc('month', rp.vencimento::timestamp)`);

    const despesasQb = this.despesasParcelasRepo
      .createQueryBuilder('dp')
      .innerJoin('fin_despesas', 'd', 'd.id = dp.despesa_id')
      .select([
        `date_trunc('month', dp.vencimento::timestamp)::text AS mes`,
        `0::numeric AS total_receitas`,
        `SUM(COALESCE(dp.valor_pago, dp.valor)) AS total_despesas`,
      ])
      .where('dp.tenant_id = :tenantId', { tenantId })
      .andWhere('dp.deleted_at IS NULL')
      .andWhere("dp.status != 'estornado'");

    if (periodoInicio) despesasQb.andWhere('dp.vencimento >= :periodoInicio', { periodoInicio });
    if (periodoFim) despesasQb.andWhere('dp.vencimento <= :periodoFim', { periodoFim });
    if (escritorioId) despesasQb.andWhere('d.escritorio_id = :escritorioId', { escritorioId });
    if (grupoEconomicoId) {
      despesasQb
        .innerJoin('escritorios', 'esc_d', 'esc_d.id = d.escritorio_id')
        .innerJoin(
          'grupo_economico_integrantes',
          'gei_d',
          'gei_d.empresa_id = esc_d.empresa_id AND gei_d.grupo_economico_id = :grupoEconomicoId',
          { grupoEconomicoId },
        );
    }

    despesasQb.groupBy(`date_trunc('month', dp.vencimento::timestamp)`);

    const [receitas, despesas] = await Promise.all([
      receitasQb.getRawMany(),
      despesasQb.getRawMany(),
    ]);

    // Agrupa por mês
    const meses: Record<string, { mes: string; totalReceitas: number; totalDespesas: number; saldo: number }> = {};

    for (const r of receitas) {
      const mes = r.mes;
      if (!meses[mes]) meses[mes] = { mes, totalReceitas: 0, totalDespesas: 0, saldo: 0 };
      meses[mes].totalReceitas += Number(r.total_receitas ?? 0);
    }

    for (const d of despesas) {
      const mes = d.mes;
      if (!meses[mes]) meses[mes] = { mes, totalReceitas: 0, totalDespesas: 0, saldo: 0 };
      meses[mes].totalDespesas += Number(d.total_despesas ?? 0);
    }

    return Object.values(meses)
      .map((m) => ({ ...m, saldo: m.totalReceitas - m.totalDespesas }))
      .sort((a, b) => a.mes.localeCompare(b.mes));
  }

  async getDre(user: JwtPayload, query: Record<string, string>) {
    const tenantId = tenantIdOf(user);
    const periodoInicio = query.periodo_de ?? null;
    const periodoFim = query.periodo_ate ?? null;

    const receitasQb = this.receitasRepo
      .createQueryBuilder('r')
      .select([
        `r.centro_custo_id AS classificacao_id`,
        `'receita' AS tipo`,
        `SUM(r.total_liquido) AS total`,
      ])
      .where('r.tenant_id = :tenantId', { tenantId })
      .andWhere('r.deleted_at IS NULL')
      .andWhere("r.status != 'cancelado'");

    if (periodoInicio) receitasQb.andWhere('r.data >= :periodoInicio', { periodoInicio });
    if (periodoFim) receitasQb.andWhere('r.data <= :periodoFim', { periodoFim });

    receitasQb.groupBy('r.centro_custo_id');

    const despesasQb = this.despesasRepo
      .createQueryBuilder('d')
      .select([
        `d.centro_custo_id AS classificacao_id`,
        `'despesa' AS tipo`,
        `SUM(d.total_compra) AS total`,
      ])
      .where('d.tenant_id = :tenantId', { tenantId })
      .andWhere('d.deleted_at IS NULL')
      .andWhere("d.status != 'cancelado'");

    if (periodoInicio) despesasQb.andWhere('d.data_compra >= :periodoInicio', { periodoInicio });
    if (periodoFim) despesasQb.andWhere('d.data_compra <= :periodoFim', { periodoFim });

    despesasQb.groupBy('d.centro_custo_id');

    const [receitas, despesas] = await Promise.all([
      receitasQb.getRawMany(),
      despesasQb.getRawMany(),
    ]);

    const totalReceitas = receitas.reduce((acc, r) => acc + Number(r.total ?? 0), 0);
    const totalDespesas = despesas.reduce((acc, d) => acc + Number(d.total ?? 0), 0);

    return {
      receitas,
      despesas,
      totalReceitas,
      totalDespesas,
      resultado: totalReceitas - totalDespesas,
    };
  }
}
