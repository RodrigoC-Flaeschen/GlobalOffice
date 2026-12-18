/*
 * Painel do gestor (Administrativo > Controladoria): o dia, os alertas e os
 * indicadores do escritório. Cada bloco só aparece se o cliente contratou o módulo
 * de onde vêm os dados (Jurídico e Financeiro; Administrativo é exigido pela rota).
 * Tudo é lido do banco do cliente da requisição.
 */
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import {
  linhaDoTempo,
  porFaixa,
  serieMensal,
  ultimos12Meses,
  type ItemDoDia,
} from './painel-regras';

const FUSO = 'America/Sao_Paulo';
const hojeBrasilia = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
const TAREFA_ABERTA = `t.situacao NOT IN ('concluida', 'recusada')`;

@Injectable()
export class PainelGestorService {
  constructor(private readonly dataSource: DataSource) {}

  async painel(user: JwtPayload) {
    const tem = (m: string) =>
      user.isMasterTenant || (user.modules ?? []).includes(m);
    const juridico = tem('juridico');
    const financeiro = tem('financeiro');
    const hoje = hojeBrasilia();
    const [dia, alertas, blocoJuridico, produtividade, blocoFinanceiro] =
      await Promise.all([
        this.hoje(hoje, juridico),
        this.alertas(hoje, juridico, financeiro),
        juridico ? this.juridico(hoje) : null,
        this.produtividade(hoje, juridico),
        financeiro ? this.financeiro(hoje) : null,
      ]);
    return {
      hoje,
      modulos: { juridico, financeiro },
      dia,
      alertas,
      juridico: blocoJuridico,
      produtividade,
      financeiro: blocoFinanceiro,
    };
  }

  // ─── Hoje ───────────────────────────────────────────────────────────────────

  private async hoje(hoje: string, juridico: boolean): Promise<ItemDoDia[]> {
    const q = <T>(sql: string) => this.dataSource.query<T[]>(sql, [hoje]);
    const [agenda, tarefas, prazos, audiencias] = await Promise.all([
      q<ItemDoDia>(
        `SELECT to_char(hora_inicio, 'HH24:MI') AS hora, 'agenda' AS tipo,
                coalesce(nullif(compromisso, ''), 'Compromisso') || coalesce(' — ' || nullif(cliente_nome, ''), '') AS titulo,
                nullif(executor, '') AS quem
           FROM agenda_geral WHERE data = $1`,
      ),
      q<ItemDoDia>(
        `SELECT NULL AS hora, 'tarefa' AS tipo,
                coalesce(nullif(t.assunto, ''), nullif(t.tipo_tarefa, ''), 'Tarefa') || coalesce(' — ' || nullif(t.cliente_nome, ''), '') AS titulo,
                nullif(t.executor, '') AS quem
           FROM tarefas t WHERE t.prazo = $1 AND ${TAREFA_ABERTA}`,
      ),
      juridico
        ? q<ItemDoDia>(
            `SELECT to_char(pz.horario_fatal, 'HH24:MI') AS hora, 'prazo' AS tipo,
                    'Prazo fatal' || coalesce(' — processo ' || nullif(p.numero, ''), '') AS titulo, u.nome AS quem
               FROM jur_prazos pz
               JOIN jur_processos p ON p.id = pz.processo_id
               LEFT JOIN users u ON u.id = pz.executor_id
              WHERE pz.prazo_fatal = $1 AND pz.cumprido_em IS NULL AND pz.deleted_at IS NULL`,
          )
        : [],
      juridico
        ? q<ItemDoDia>(
            `SELECT to_char(a.horario, 'HH24:MI') AS hora, 'audiencia' AS tipo,
                    'Audiência' || coalesce(' — processo ' || nullif(p.numero, ''), '') AS titulo, NULL AS quem
               FROM jur_audiencias a JOIN jur_processos p ON p.id = a.processo_id
              WHERE a.data = $1 AND a.deleted_at IS NULL`,
          )
        : [],
    ]);
    return linhaDoTempo([...agenda, ...tarefas, ...prazos, ...audiencias]);
  }

  // ─── Alertas críticos e urgentes ────────────────────────────────────────────

  private async alertas(hoje: string, juridico: boolean, financeiro: boolean) {
    const um = async (sql: string, params: unknown[] = []) =>
      (
        await this.dataSource.query<{ quantidade: number; valor: number }[]>(
          sql,
          params,
        )
      )[0];
    const lista: {
      chave: string;
      titulo: string;
      quantidade: number;
      valor?: number;
      link: string;
    }[] = [];
    const [semExecutor, cronometros] = await Promise.all([
      um(
        `SELECT count(*)::int AS quantidade FROM tarefas t WHERE coalesce(trim(t.executor), '') = '' AND ${TAREFA_ABERTA}`,
      ),
      um(
        `SELECT count(*)::int AS quantidade FROM cronometros WHERE status = 'em-andamento' AND inicio < now() - interval '12 hours'`,
      ),
    ]);
    lista.push(
      {
        chave: 'tarefas-sem-responsavel',
        titulo: 'Tarefas sem responsável',
        quantidade: semExecutor.quantidade,
        link: '/administrativo/controladoria/tarefas-consulta',
      },
      {
        chave: 'cronometros-abertos',
        titulo: 'Cronômetros esquecidos abertos (mais de 12 horas)',
        quantidade: cronometros.quantidade,
        link: '/administrativo/banco-horas/cronometros',
      },
    );
    if (financeiro) {
      const [receber, pagar] = await Promise.all([
        um(
          `SELECT count(*)::int AS quantidade, coalesce(sum(valor), 0)::float AS valor
             FROM fin_receitas_parcelas WHERE status = 'aberto' AND vencimento < $1 AND deleted_at IS NULL`,
          [hoje],
        ),
        um(
          `SELECT count(*)::int AS quantidade, coalesce(sum(valor), 0)::float AS valor
             FROM fin_despesas_parcelas WHERE status = 'aberto' AND vencimento < $1 AND deleted_at IS NULL`,
          [hoje],
        ),
      ]);
      lista.push(
        {
          chave: 'receber-vencido',
          titulo: 'Parcelas a receber vencidas',
          ...receber,
          link: '/financeiro/receitas/consulta',
        },
        {
          chave: 'pagar-vencido',
          titulo: 'Parcelas a pagar vencidas',
          ...pagar,
          link: '/financeiro/despesas/consulta',
        },
      );
    }
    if (juridico) {
      const [prazos, requisitorios] = await Promise.all([
        um(
          `SELECT count(*)::int AS quantidade FROM jur_prazos
            WHERE prazo_fatal < $1 AND cumprido_em IS NULL AND deleted_at IS NULL`,
          [hoje],
        ),
        um(
          `SELECT count(*)::int AS quantidade FROM jur_requisitorios
            WHERE situacao IN ('disponivel', 'alvara') AND baixa_por IS NULL AND deleted_at IS NULL`,
        ),
      ]);
      lista.push(
        {
          chave: 'prazos-vencidos',
          titulo: 'Prazos fatais vencidos sem cumprimento',
          ...prazos,
          link: '/juridico/prazos/consulta',
        },
        {
          chave: 'requisitorios-sem-baixa',
          titulo: 'Requisitórios disponíveis sem baixa',
          ...requisitorios,
          link: '/juridico/rpv-precatorios',
        },
      );
    }
    return lista;
  }

  // ─── Jurídico ───────────────────────────────────────────────────────────────

  private async juridico(hoje: string) {
    const meses = ultimos12Meses(hoje);
    const inicio = `${meses[0]}-01`;
    const [prazos, porArea, novos, encerrados, outros] = await Promise.all([
      this.dataSource.query<{ faixa: string; quantidade: number }[]>(
        `SELECT CASE WHEN prazo_fatal < $1 THEN 'Vencidos'
                     WHEN prazo_fatal = $1 THEN 'Hoje'
                     WHEN prazo_fatal <= $1::date + 7 THEN 'Próximos 7 dias'
                     WHEN prazo_fatal <= $1::date + 30 THEN 'De 8 a 30 dias'
                     ELSE 'Depois de 30 dias' END AS faixa, count(*)::int AS quantidade
           FROM jur_prazos WHERE cumprido_em IS NULL AND deleted_at IS NULL GROUP BY 1`,
        [hoje],
      ),
      this.dataSource.query<{ area: string; quantidade: number }[]>(
        `SELECT coalesce(g.descricao, 'Sem área') AS area, count(*)::int AS quantidade
           FROM jur_processos p LEFT JOIN tabelas_itens g ON g.id = p.area_id
          WHERE p.deleted_at IS NULL AND p.data_encerramento IS NULL
          GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10`,
      ),
      this.dataSource.query<{ mes: string; valor: number }[]>(
        `SELECT to_char(created_at AT TIME ZONE '${FUSO}', 'YYYY-MM') AS mes, count(*)::int AS valor
           FROM jur_processos WHERE deleted_at IS NULL AND created_at >= $1::date GROUP BY 1`,
        [inicio],
      ),
      this.dataSource.query<{ mes: string; valor: number }[]>(
        `SELECT to_char(data_encerramento, 'YYYY-MM') AS mes, count(*)::int AS valor
           FROM jur_processos WHERE deleted_at IS NULL AND data_encerramento >= $1::date GROUP BY 1`,
        [inicio],
      ),
      this.dataSource.query<
        { ativos: number; captura: number; parados: number }[]
      >(
        `SELECT count(*)::int AS ativos,
                count(*) FILTER (WHERE p.captura_robo)::int AS captura,
                count(*) FILTER (WHERE NOT EXISTS (
                  SELECT 1 FROM jur_andamentos a
                   WHERE a.processo_id = p.id AND a.deleted_at IS NULL AND a.data >= $1::date - 90))::int AS parados
           FROM jur_processos p WHERE p.deleted_at IS NULL AND p.data_encerramento IS NULL`,
        [hoje],
      ),
    ]);
    const ordem = [
      'Vencidos',
      'Hoje',
      'Próximos 7 dias',
      'De 8 a 30 dias',
      'Depois de 30 dias',
    ];
    return {
      prazosPendentes: ordem.map((faixa) => ({
        faixa,
        quantidade: prazos.find((p) => p.faixa === faixa)?.quantidade ?? 0,
      })),
      processosPorArea: porArea,
      novosPorMes: serieMensal(meses, novos),
      encerradosPorMes: serieMensal(meses, encerrados),
      processosAtivos: outros[0].ativos,
      capturaAutomatica: outros[0].captura,
      semMovimentacao90Dias: outros[0].parados,
    };
  }

  // ─── Produtividade ──────────────────────────────────────────────────────────

  private async produtividade(hoje: string, juridico: boolean) {
    const mes = hoje.slice(0, 7);
    const [tarefas, atendimentos, prazos] = await Promise.all([
      this.dataSource.query<
        {
          pessoa: string;
          concluidasNoMes: number;
          emAberto: number;
          atrasadas: number;
        }[]
      >(
        `SELECT coalesce(nullif(trim(t.executor), ''), 'Sem responsável') AS pessoa,
                count(*) FILTER (WHERE t.situacao = 'concluida' AND to_char(t.conclusao, 'YYYY-MM') = $2)::int AS "concluidasNoMes",
                count(*) FILTER (WHERE ${TAREFA_ABERTA})::int AS "emAberto",
                count(*) FILTER (WHERE ${TAREFA_ABERTA} AND t.prazo < $1)::int AS atrasadas
           FROM tarefas t GROUP BY 1
          HAVING count(*) FILTER (WHERE ${TAREFA_ABERTA} OR to_char(t.conclusao, 'YYYY-MM') = $2) > 0
          ORDER BY 3 DESC, 1 LIMIT 30`,
        [hoje, mes],
      ),
      this.dataSource.query<{ pessoa: string; quantidade: number }[]>(
        `SELECT coalesce(nullif(trim(executor), ''), 'Sem responsável') AS pessoa, count(*)::int AS quantidade
           FROM atendimentos WHERE to_char(data, 'YYYY-MM') = $1 GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 30`,
        [mes],
      ),
      juridico
        ? this.dataSource.query<
            {
              pessoa: string;
              pendentes: number;
              vencidos: number;
              cumpridosNoMes: number;
            }[]
          >(
            `SELECT coalesce(u.nome, 'Sem responsável') AS pessoa,
                    count(*) FILTER (WHERE pz.cumprido_em IS NULL)::int AS pendentes,
                    count(*) FILTER (WHERE pz.cumprido_em IS NULL AND pz.prazo_fatal < $1)::int AS vencidos,
                    count(*) FILTER (WHERE to_char(pz.cumprido_em, 'YYYY-MM') = $2)::int AS "cumpridosNoMes"
               FROM jur_prazos pz LEFT JOIN users u ON u.id = pz.executor_id
              WHERE pz.deleted_at IS NULL AND (pz.cumprido_em IS NULL OR to_char(pz.cumprido_em, 'YYYY-MM') = $2)
              GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 30`,
            [hoje, mes],
          )
        : null,
    ]);
    return { tarefas, atendimentos, prazos };
  }

  // ─── Financeiro ─────────────────────────────────────────────────────────────

  private async financeiro(hoje: string) {
    const meses = ultimos12Meses(hoje);
    const inicio = `${meses[0]}-01`;
    const [vencidas, recebido, pago, aberto, boletos] = await Promise.all([
      this.dataSource.query<{ dias: number; valor: number }[]>(
        `SELECT ($1::date - vencimento)::int AS dias, valor::float AS valor
           FROM fin_receitas_parcelas WHERE status = 'aberto' AND vencimento < $1 AND deleted_at IS NULL`,
        [hoje],
      ),
      this.dataSource.query<{ mes: string; valor: number }[]>(
        `SELECT to_char(data_recebimento, 'YYYY-MM') AS mes, coalesce(sum(coalesce(valor_recebido, valor)), 0)::float AS valor
           FROM fin_receitas_parcelas WHERE status = 'pago' AND data_recebimento >= $1::date AND deleted_at IS NULL GROUP BY 1`,
        [inicio],
      ),
      this.dataSource.query<{ mes: string; valor: number }[]>(
        `SELECT to_char(data_pagamento, 'YYYY-MM') AS mes, coalesce(sum(coalesce(valor_pago, valor)), 0)::float AS valor
           FROM fin_despesas_parcelas WHERE status = 'pago' AND data_pagamento >= $1::date AND deleted_at IS NULL GROUP BY 1`,
        [inicio],
      ),
      this.dataSource.query<{ aReceber: number; aPagar: number }[]>(
        `SELECT (SELECT coalesce(sum(valor), 0) FROM fin_receitas_parcelas WHERE status = 'aberto' AND deleted_at IS NULL)::float AS "aReceber",
                (SELECT coalesce(sum(valor), 0) FROM fin_despesas_parcelas WHERE status = 'aberto' AND deleted_at IS NULL)::float AS "aPagar"`,
      ),
      this.dataSource.query<
        { situacao: string; quantidade: number; valor: number }[]
      >(
        `SELECT status AS situacao, count(*)::int AS quantidade, coalesce(sum(valor), 0)::float AS valor
           FROM fin_boletos WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC`,
      ),
    ]);
    return {
      aReceberEmAberto: aberto[0].aReceber,
      aPagarEmAberto: aberto[0].aPagar,
      receberVencidoPorFaixa: porFaixa(vencidas),
      recebidoPorMes: serieMensal(meses, recebido),
      pagoPorMes: serieMensal(meses, pago),
      boletosPorSituacao: boletos,
    };
  }
}
