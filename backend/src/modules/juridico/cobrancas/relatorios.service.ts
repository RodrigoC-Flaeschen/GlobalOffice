/*
 * Consulta devedores (Jurídico › Cobranças/Execuções): os cinco relatórios da produção.
 *   Prescrições            devedores sem processo com parcelas vencidas até o limite
 *   Totalizações           por UF: devedores, ajuizados, com acordo e valores
 *   Produção de ajuizamentos  devedores ajuizados no período, com o resumo por mês
 *   Produção de acordos    acordos dos devedores no período, com o resumo por mês
 *   Extrato de acordos por UF  quantidade, à vista/parcelado, valor, recebido e em aberto
 * O valor de corte vale para todos: só entra o devedor com dívida a partir dele.
 */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { consultar } from '../consultar';
import { DevedorEntity } from './devedor.entity';
import { limitePrescricaoPadrao, tipoDoAcordo } from './regras';
import { RelatorioDevedoresDto } from './dto/relatorios.dto';

const HOJE = `(now() AT TIME ZONE 'America/Sao_Paulo')::date`;

/** Total do acordo: entrada + parcelamentos (qtd × valor). */
const VALOR_ACORDO = `(coalesce(a.entrada_valor, 0) + coalesce((
  SELECT sum((p->>'qtd')::numeric * (p->>'valor')::numeric)
    FROM jsonb_array_elements(a.parcelamentos) p), 0))`;
/** Número de pagamentos: a entrada conta como um. */
const PAGAMENTOS = `((CASE WHEN coalesce(a.entrada_valor, 0) > 0 THEN 1 ELSE 0 END) + coalesce((
  SELECT sum((p->>'qtd')::int) FROM jsonb_array_elements(a.parcelamentos) p), 0))`;
/** Recebido: parcelas quitadas da receita do acordo no Financeiro. */
const RECEBIDO = `coalesce((
  SELECT sum(coalesce(x.valor_recebido, x.valor)) FROM fin_receitas_parcelas x
   WHERE x.receita_id = a.receita_id AND x.deleted_at IS NULL AND x.status = 'quitado'), 0)`;

type Paginado<T> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class RelatoriosDevedoresService {
  constructor(
    @InjectRepository(DevedorEntity)
    private readonly repo: Repository<DevedorEntity>,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  /**
   * Devedores que entram no relatório (UF e valor de corte), com a dívida total.
   * Devolve o SQL do CTE "dv" e os parâmetros já numerados.
   */
  private base(f: RelatorioDevedoresDto) {
    const params: unknown[] = [];
    const where = ['d.deleted_at IS NULL'];
    if (f.uf) {
      params.push(f.uf.toUpperCase());
      where.push(`d.uf = $${params.length}`);
    }
    let corte = '';
    if (f.valorCorte) {
      params.push(f.valorCorte);
      corte = `WHERE t.total >= $${params.length}`;
    }
    const cte = `dv AS (
      SELECT * FROM (
        SELECT d.id, d.pessoa_id, d.uf, d.processo_id, d.data_ajuizamento, d.matricula,
               d.credor_id,
               coalesce((SELECT sum(x.valor) FROM jur_devedor_dividas x
                          WHERE x.devedor_id = d.id), 0) AS total
          FROM jur_devedores d
         WHERE ${where.join(' AND ')}
      ) t ${corte})`;
    const p = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    return { cte, params, p };
  }

  private periodo(
    f: RelatorioDevedoresDto,
    p: (v: unknown) => string,
    coluna: string,
  ) {
    const partes = [`${coluna} <= ${f.ate ? `${p(f.ate)}::date` : HOJE}`];
    if (f.de) partes.push(`${coluna} >= ${p(f.de)}::date`);
    return partes.join(' AND ');
  }

  private async paginar<T>(
    sql: string,
    ordem: string,
    params: unknown[],
    f: RelatorioDevedoresDto,
  ): Promise<Paginado<T>> {
    const { page = 1, limit = 20 } = f;
    const [{ total }] = await consultar<{ total: number }>(
      this.m,
      `SELECT count(*)::int AS total FROM (${sql}) t`,
      params,
    );
    const data = await consultar<T>(
      this.m,
      `${sql} ORDER BY ${ordem} LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Prescrições ────────────────────────────────────────────────────────────

  async prescricoes(f: RelatorioDevedoresDto) {
    const hoje = await this.hoje();
    const limite = f.limitePrescricao ?? limitePrescricaoPadrao(f.ate ?? hoje);
    const { cte, params, p } = this.base(f);
    const lim = p(limite);
    const sql = `WITH ${cte}
      SELECT dv.id, pe.nome, pe.cpf_cnpj AS cpf, dv.matricula, dv.uf, cr.nome AS credor,
             pr.qtd::int AS parcelas, pr.valor::float AS "valorPrescrito",
             to_char(pr.primeiro, 'YYYY-MM-DD') AS "primeiroVencimento",
             dv.total::float AS "dividaOriginal"
        FROM dv
        JOIN pessoas pe ON pe.id = dv.pessoa_id
        LEFT JOIN pessoas cr ON cr.id = dv.credor_id
        JOIN LATERAL (
          SELECT count(*) AS qtd, sum(x.valor) AS valor, min(x.vencimento) AS primeiro
            FROM jur_devedor_dividas x
           WHERE x.devedor_id = dv.id AND x.vencimento <= ${lim}::date
        ) pr ON pr.qtd > 0
       WHERE dv.processo_id IS NULL`;
    const lista = await this.paginar<Record<string, unknown>>(
      sql,
      `"valorPrescrito" DESC, nome, id`,
      params,
      f,
    );
    const [totais] = await consultar<{ devedores: number; valor: number }>(
      this.m,
      `SELECT count(*)::int AS devedores, coalesce(sum("valorPrescrito"), 0)::float AS valor
         FROM (${sql}) t`,
      params,
    );
    return { limitePrescricao: limite, ...lista, totais };
  }

  // ─── Totalizações por UF ────────────────────────────────────────────────────

  async totalizacoes(f: RelatorioDevedoresDto) {
    const { cte, params, p } = this.base(f);
    const ate = f.ate ? `${p(f.ate)}::date` : HOJE;
    const linhas = await consultar<Record<string, number | string | null>>(
      this.m,
      `WITH ${cte}, vencida AS (
         SELECT dv.*, coalesce((SELECT sum(x.valor) FROM jur_devedor_dividas x
                                 WHERE x.devedor_id = dv.id AND x.vencimento <= ${ate}), 0) AS vencido,
                EXISTS (SELECT 1 FROM jur_acordos a
                         WHERE a.devedor_id = dv.pessoa_id AND a.deleted_at IS NULL
                           AND a.data_registro <= ${ate}) AS com_acordo
           FROM dv)
       SELECT coalesce(uf, '—') AS uf,
              count(*)::int AS devedores,
              count(*) FILTER (WHERE processo_id IS NOT NULL)::int AS ajuizados,
              count(*) FILTER (WHERE processo_id IS NULL)::int AS "naoAjuizados",
              count(*) FILTER (WHERE com_acordo)::int AS "comAcordo",
              sum(total)::float AS "dividaOriginal",
              sum(vencido)::float AS "vencidoAte",
              coalesce(sum(total) FILTER (WHERE processo_id IS NOT NULL), 0)::float AS "valorAjuizado"
         FROM vencida
        GROUP BY coalesce(uf, '—')
        ORDER BY 1`,
      params,
    );
    return { data: linhas, totais: somar(linhas, 'uf') };
  }

  // ─── Produção de ajuizamentos ───────────────────────────────────────────────

  async ajuizamentos(f: RelatorioDevedoresDto) {
    const { cte, params, p } = this.base(f);
    const sql = `WITH ${cte}
      SELECT dv.id, to_char(dv.data_ajuizamento, 'YYYY-MM-DD') AS "dataAjuizamento",
             pe.nome, dv.matricula, dv.uf, dv.processo_id AS "processoId", pr.pasta, pr.numero,
             dv.total::float AS "dividaOriginal", coalesce(pr.valor_causa, 0)::float AS "valorCausa"
        FROM dv
        JOIN pessoas pe ON pe.id = dv.pessoa_id
        JOIN jur_processos pr ON pr.id = dv.processo_id
       WHERE ${this.periodo(f, p, 'dv.data_ajuizamento')}`;
    const lista = await this.paginar(
      sql,
      `"dataAjuizamento" DESC, nome, id`,
      params,
      f,
    );
    const meses = await consultar<Record<string, number | string>>(
      this.m,
      `SELECT left("dataAjuizamento", 7) AS mes, count(*)::int AS quantidade,
              sum("dividaOriginal")::float AS "dividaOriginal", sum("valorCausa")::float AS "valorCausa"
         FROM (${sql}) t GROUP BY 1 ORDER BY 1`,
      params,
    );
    return { ...lista, meses, totais: somar(meses, 'mes') };
  }

  // ─── Acordos (produção e extrato por UF) ────────────────────────────────────

  private acordos(f: RelatorioDevedoresDto) {
    const { cte, params, p } = this.base(f);
    const filtros = [this.periodo(f, p, 'a.data_registro')];
    if (f.tipoAcordo === 'vista') filtros.push(`${PAGAMENTOS} <= 1`);
    if (f.tipoAcordo === 'parcelado') filtros.push(`${PAGAMENTOS} > 1`);
    const sql = `WITH ${cte}
      SELECT a.id, to_char(a.data_registro, 'YYYY-MM-DD') AS "dataRegistro",
             pe.nome, dv.uf, a.processo_id AS "processoId", pr.pasta, pr.numero,
             ${VALOR_ACORDO}::float AS valor, ${PAGAMENTOS}::int AS pagamentos,
             ${RECEBIDO}::float AS recebido
        FROM jur_acordos a
        JOIN LATERAL (SELECT * FROM dv WHERE dv.pessoa_id = a.devedor_id ORDER BY dv.id LIMIT 1) dv ON true
        JOIN pessoas pe ON pe.id = a.devedor_id
        LEFT JOIN jur_processos pr ON pr.id = a.processo_id
       WHERE a.deleted_at IS NULL AND ${filtros.join(' AND ')}`;
    return { sql, params };
  }

  async producaoAcordos(f: RelatorioDevedoresDto) {
    const { sql, params } = this.acordos(f);
    const lista = await this.paginar<{ pagamentos: number }>(
      sql,
      `"dataRegistro" DESC, nome, id`,
      params,
      f,
    );
    const meses = await consultar<Record<string, number | string>>(
      this.m,
      `SELECT left("dataRegistro", 7) AS mes, count(*)::int AS quantidade,
              sum(valor)::float AS valor, sum(recebido)::float AS recebido
         FROM (${sql}) t GROUP BY 1 ORDER BY 1`,
      params,
    );
    return {
      ...lista,
      data: lista.data.map((a) => ({ ...a, tipo: tipoDoAcordo(a.pagamentos) })),
      meses,
      totais: somar(meses, 'mes'),
    };
  }

  async extratoPorUf(f: RelatorioDevedoresDto) {
    const { sql, params } = this.acordos(f);
    const linhas = await consultar<Record<string, number | string>>(
      this.m,
      `SELECT coalesce(uf, '—') AS uf, count(*)::int AS acordos,
              count(*) FILTER (WHERE pagamentos <= 1)::int AS "aVista",
              count(*) FILTER (WHERE pagamentos > 1)::int AS parcelados,
              sum(valor)::float AS valor, sum(recebido)::float AS recebido,
              (sum(valor) - sum(recebido))::float AS "emAberto"
         FROM (${sql}) t GROUP BY 1 ORDER BY 1`,
      params,
    );
    return { data: linhas, totais: somar(linhas, 'uf') };
  }

  private async hoje() {
    const [{ hoje }] = await consultar<{ hoje: string }>(
      this.m,
      `SELECT to_char(${HOJE}, 'YYYY-MM-DD') AS hoje`,
    );
    return hoje;
  }
}

/** Linha de total: soma as colunas numéricas (em centavos para não acumular erro). */
function somar(linhas: Record<string, unknown>[], rotulo: string) {
  const total: Record<string, number | string> = { [rotulo]: 'Total' };
  for (const l of linhas)
    for (const [k, v] of Object.entries(l))
      if (typeof v === 'number')
        total[k] =
          (Math.round(Number(total[k] ?? 0) * 100) + Math.round(v * 100)) / 100;
  return total;
}
