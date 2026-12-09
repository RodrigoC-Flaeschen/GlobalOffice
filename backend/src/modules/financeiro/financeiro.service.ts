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
import { IsNull, Repository } from 'typeorm';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { ReceitaEntity } from './entities/receita.entity';
import { ReceitaParcelaEntity } from './entities/receita-parcela.entity';
import { DespesaEntity } from './entities/despesa.entity';
import { DespesaParcelaEntity } from './entities/despesa-parcela.entity';
import { RascunhoEntity } from './entities/rascunho.entity';
import { ContratoFinanceiroEntity } from './entities/contrato-financeiro.entity';
import { stripProtectedFields, tenantIdOf } from 'src/common/tenant';

@Injectable()
export class FinanceiroService {
  constructor(
    @InjectRepository(ReceitaEntity)
    private readonly receitasRepo: Repository<ReceitaEntity>,

    @InjectRepository(ReceitaParcelaEntity)
    private readonly receitasParcelasRepo: Repository<ReceitaParcelaEntity>,

    @InjectRepository(DespesaEntity)
    private readonly despesasRepo: Repository<DespesaEntity>,

    @InjectRepository(DespesaParcelaEntity)
    private readonly despesasParcelasRepo: Repository<DespesaParcelaEntity>,

    @InjectRepository(RascunhoEntity)
    private readonly rascunhosRepo: Repository<RascunhoEntity>,

    @InjectRepository(ContratoFinanceiroEntity)
    private readonly contratosRepo: Repository<ContratoFinanceiroEntity>,
  ) {}

  // ─── Helpers ────────────────────────────────────────────────────────────────

  // Sempre um uuid válido (lança 403 se o usuário não tiver tenant). Nunca retorna null,
  // pois o TypeORM ignora silenciosamente `where: { tenantId: null }` e devolveria
  // registros de todos os clientes.
  private tenantWhere(user: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(user) };
  }

  // ─── Receitas ────────────────────────────────────────────────────────────────

  findAllReceitas(user: JwtPayload, query: Record<string, string>) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { ...this.tenantWhere(user), deletedAt: IsNull() };

    if (query.status) where.status = query.status;
    if (query.cliente_id) where.clienteId = Number(query.cliente_id);
    if (query.escritorio_id) where.escritorioId = Number(query.escritorio_id);

    return this.receitasRepo.find({
      where,
      order: { data: 'DESC', id: 'DESC' },
    });
  }

  async findOneReceita(id: number, user: JwtPayload) {
    const receita = await this.receitasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!receita) throw new NotFoundException('Receita não encontrada');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parcelas = await this.receitasParcelasRepo.find({
      where: { receitaId: id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
      order: { numeroParcela: 'ASC' },
    });

    return { ...receita, parcelas };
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

  // ─── Despesas ────────────────────────────────────────────────────────────────

  findAllDespesas(user: JwtPayload, query: Record<string, string>) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { ...this.tenantWhere(user), deletedAt: IsNull() };

    if (query.status) where.status = query.status;
    if (query.fornecedor_id) where.fornecedorId = Number(query.fornecedor_id);
    if (query.escritorio_id) where.escritorioId = Number(query.escritorio_id);

    return this.despesasRepo.find({
      where,
      order: { dataCompra: 'DESC', id: 'DESC' },
    });
  }

  async findOneDespesa(id: number, user: JwtPayload) {
    const despesa = await this.despesasRepo.findOne({
      where: { id, ...this.tenantWhere(user), deletedAt: IsNull() },
    });
    if (!despesa) throw new NotFoundException('Despesa não encontrada');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parcelas = await this.despesasParcelasRepo.find({
      where: { despesaId: id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as any,
      order: { numeroParcela: 'ASC' },
    });

    return { ...despesa, parcelas };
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

  // ─── Rascunhos ───────────────────────────────────────────────────────────────

  findAllRascunhos(user: JwtPayload, query: Record<string, string>) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { ...this.tenantWhere(user), deletedAt: IsNull() };
    if (query.situacao) where.situacao = query.situacao;
    return this.rascunhosRepo.find({ where, order: { data: 'DESC', id: 'DESC' } });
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

  // ─── Relatórios ──────────────────────────────────────────────────────────────

  async getFluxoCaixa(user: JwtPayload, query: Record<string, string>) {
    const tenantId = tenantIdOf(user);
    const periodoInicio = query.periodo_de ?? null;
    const periodoFim = query.periodo_ate ?? null;

    const receitasQb = this.receitasParcelasRepo
      .createQueryBuilder('rp')
      .select([
        `date_trunc('month', rp.vencimento::timestamp) AS mes`,
        `SUM(COALESCE(rp.valor_recebido, rp.valor)) AS total_receitas`,
        `0::numeric AS total_despesas`,
      ])
      .where('rp.tenant_id = :tenantId', { tenantId })
      .andWhere('rp.deleted_at IS NULL')
      .andWhere("rp.status != 'estornado'");

    if (periodoInicio) receitasQb.andWhere('rp.vencimento >= :periodoInicio', { periodoInicio });
    if (periodoFim) receitasQb.andWhere('rp.vencimento <= :periodoFim', { periodoFim });

    receitasQb.groupBy(`date_trunc('month', rp.vencimento::timestamp)`);

    const despesasQb = this.despesasParcelasRepo
      .createQueryBuilder('dp')
      .select([
        `date_trunc('month', dp.vencimento::timestamp) AS mes`,
        `0::numeric AS total_receitas`,
        `SUM(COALESCE(dp.valor_pago, dp.valor)) AS total_despesas`,
      ])
      .where('dp.tenant_id = :tenantId', { tenantId })
      .andWhere('dp.deleted_at IS NULL')
      .andWhere("dp.status != 'estornado'");

    if (periodoInicio) despesasQb.andWhere('dp.vencimento >= :periodoInicio', { periodoInicio });
    if (periodoFim) despesasQb.andWhere('dp.vencimento <= :periodoFim', { periodoFim });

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
