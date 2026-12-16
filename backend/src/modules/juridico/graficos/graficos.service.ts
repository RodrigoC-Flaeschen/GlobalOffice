/*
 * Gráficos judiciais e o painel "Totalizações da base de processos" da tela inicial.
 * Só leitura: conta os processos do banco do cliente, com os filtros da tela.
 */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { consultar } from '../consultar';
import { ProcessoEntity } from '../processos/processo.entity';
import { NOMES_AGRUPAMENTO, sqlDoAgrupamento } from './agrupamentos';
import { FiltroGraficosDto, GraficoDto } from './graficos.dto';

/** Barras demais não cabem num gráfico; a tela junta o resto em "Outros". */
const MAX_BARRAS = 500;

export interface BarraGrafico {
  chave: string | null;
  rotulo: string | null;
  quantidade: number;
}

@Injectable()
export class GraficosService {
  constructor(
    @InjectRepository(ProcessoEntity)
    private readonly repo: Repository<ProcessoEntity>,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  /** WHERE dos filtros da tela; p = jur_processos. */
  private filtros(f: FiltroGraficosDto) {
    const where = ['p.deleted_at IS NULL'];
    const params: unknown[] = [];
    const filtro = (sql: string, v: unknown) => {
      if (v === undefined || v === null || v === '') return;
      params.push(v);
      where.push(sql.replaceAll('?', `$${params.length}`));
    };
    filtro('p.data_ajuizamento >= ?', f.ajuizamentoDe);
    filtro('p.data_ajuizamento <= ?', f.ajuizamentoAte);
    filtro('p.foro_id = ?', f.foroId);
    filtro('p.acao_id = ?', f.acaoId);
    filtro('p.materia_id = ?', f.materiaId);
    filtro(
      `EXISTS (SELECT 1 FROM jur_processo_partes x
                WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.pessoa_id = ?)`,
      f.clienteId,
    );
    filtro(
      `EXISTS (SELECT 1 FROM jur_processo_advogados x
                WHERE x.processo_id = p.id AND x.advogado_id = ?)`,
      f.advogadoId,
    );
    if (f.situacao === 'ativos') where.push('p.data_encerramento IS NULL');
    if (f.situacao === 'encerrados')
      where.push('p.data_encerramento IS NOT NULL');
    return { where: where.join(' AND '), params };
  }

  async grafico(f: GraficoDto) {
    const agrupar = f.agrupar ?? 'acao';
    const s = sqlDoAgrupamento(agrupar);
    const { where, params } = this.filtros(f);
    const barras = await consultar<BarraGrafico>(
      this.m,
      `SELECT * FROM (
         SELECT ${s.chave}::text AS chave, ${s.rotulo} AS rotulo,
                count(DISTINCT p.id)::int AS quantidade
           FROM jur_processos p ${s.join}
          WHERE ${where}
          GROUP BY 1, 2) t
        ORDER BY ${s.ordem}
        LIMIT ${MAX_BARRAS}`,
      params,
    );
    const [{ total }] = await consultar<{ total: number }>(
      this.m,
      `SELECT count(*)::int AS total FROM jur_processos p WHERE ${where}`,
      params,
    );
    return { agrupar, titulo: NOMES_AGRUPAMENTO[agrupar], total, barras };
  }

  /** Números do painel da tela inicial (todos os processos, ativos e encerrados). */
  async totais() {
    const [t] = await consultar<{
      processos: number;
      ativos: number;
      valorCausa: number;
      sucumbencia: number;
      honorarios: number;
    }>(
      this.m,
      `SELECT count(*)::int AS processos,
              count(*) FILTER (WHERE data_encerramento IS NULL)::int AS ativos,
              COALESCE(sum(valor_causa), 0)::float AS "valorCausa",
              COALESCE(sum(sucumbencia), 0)::float AS sucumbencia,
              COALESCE(sum(honorarios_advocaticios), 0)::float AS honorarios
         FROM jur_processos WHERE deleted_at IS NULL`,
    );
    return t;
  }
}
