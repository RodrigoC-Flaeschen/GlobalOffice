import { MigrationInterface, QueryRunner } from 'typeorm';
import { listTenantTables } from '../tenant-tables';

/**
 * Tira a coluna tenant_id das tabelas de negócio. Desde a migration 142 o código não
 * filtra nem grava mais essa coluna: cada cliente tem o próprio banco e o banco central
 * guarda só os dados da Qualidata.
 *
 * No banco central, antes de tirar a coluna, apaga as linhas de negócio que ainda sejam
 * de outro cliente (cópias antigas ou cargas de demonstração das migrations): sem a
 * coluna, elas passariam a parecer dados da Qualidata. A atualização da homologação
 * (atualizar.bat) faz backup de todos os bancos antes de rodar as migrations.
 *
 * Os índices únicos que incluíam o cliente passam a valer para o banco todo:
 *   pessoas (CPF/CNPJ), fin_extrato_bancario (conta + fitid), ia_configs (provedor) e
 *   fin_config_propostas (uma configuração ativa). whatsapp_configs deixa de ter único.
 *
 * Continuam com tenant_id (saem numa etapa própria): cadastro central (tenants,
 * tenant_modules, tenant_features), catálogos com itens globais (eventos, tabelas_itens)
 * e login (users, profiles).
 */

const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;
const MANTER = [
  'tenant_modules',
  'tenant_features',
  'eventos',
  'tabelas_itens',
  'users',
  'profiles',
];
const MASTER_CNPJ = '26481887000170';
const DOC = `regexp_replace((cpf_cnpj)::text, '[^0-9]'::text, ''::text, 'g'::text)`;
const DOC_PREENCHIDO = `regexp_replace((COALESCE(cpf_cnpj, ''::character varying))::text, '[^0-9]'::text, ''::text, 'g'::text) <> ''::text`;

async function tabelasDeNegocio(queryRunner: QueryRunner): Promise<string[]> {
  return (await listTenantTables(queryRunner)).filter(
    (t) => !MANTER.includes(t),
  );
}

/** Id da Qualidata, se este for o banco central (no banco do cliente não existe). */
async function qualidata(queryRunner: QueryRunner): Promise<string | null> {
  const r = (await queryRunner.query(
    `SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1`,
    [MASTER_CNPJ],
  )) as { id: string }[];
  return r[0]?.id ?? null;
}

/** Roda os DELETEs adiando os que esbarram em chave estrangeira (erro 23503). */
async function apagarRespeitandoChaves(
  queryRunner: QueryRunner,
  sqls: string[],
  params: unknown[],
) {
  const emTransacao = queryRunner.isTransactionActive;
  let pendentes = sqls;
  while (pendentes.length > 0) {
    const falharam: string[] = [];
    for (const sql of pendentes) {
      if (emTransacao) await queryRunner.query('SAVEPOINT apagar_copias');
      try {
        await queryRunner.query(sql, params);
        if (emTransacao)
          await queryRunner.query('RELEASE SAVEPOINT apagar_copias');
      } catch (err) {
        if (emTransacao)
          await queryRunner.query('ROLLBACK TO SAVEPOINT apagar_copias');
        if ((err as { code?: string }).code !== '23503') throw err;
        falharam.push(sql);
      }
    }
    if (falharam.length === pendentes.length) {
      throw new Error(
        `Chaves estrangeiras impediram a limpeza: ${falharam.join('; ')}`,
      );
    }
    pendentes = falharam;
  }
}

export class RemoveTenantIdDasTabelasDeNegocio1737000000143 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const tabelas = await tabelasDeNegocio(queryRunner);
    const master = await qualidata(queryRunner);
    if (master) {
      await apagarRespeitandoChaves(
        queryRunner,
        tabelas.map(
          (t) =>
            `DELETE FROM ${q(t)} WHERE tenant_id IS NOT NULL AND tenant_id <> $1`,
        ),
        [master],
      );
    }
    for (const t of tabelas) {
      // Some junto: chave estrangeira para tenants e índices que usam a coluna.
      await queryRunner.query(
        `ALTER TABLE ${q(t)} DROP COLUMN IF EXISTS tenant_id`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_pessoas_documento ON pessoas (${DOC})
        WHERE deleted_at IS NULL AND NOT documento_duplicado AND ${DOC_PREENCHIDO};
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_extrato_bancario_conta_fitid
        ON fin_extrato_bancario (conta_id, fitid) WHERE fitid IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_ia_configs_provider ON ia_configs (provider);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_fin_config_propostas_ativa
        ON fin_config_propostas ((true)) WHERE deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // A coluna volta preenchida com o dono do banco: a Qualidata no central, o próprio
    // cliente no banco dele (o único em tenants). As cópias apagadas não voltam (use o
    // backup feito pelo atualizar.bat).
    const dono =
      (await qualidata(queryRunner)) ??
      (
        (await queryRunner.query(
          `SELECT id FROM tenants WHERE (SELECT count(*) FROM tenants) = 1`,
        )) as { id: string }[]
      )[0]?.id ??
      null;
    await queryRunner.query(`
      DROP INDEX IF EXISTS uq_pessoas_documento;
      DROP INDEX IF EXISTS idx_fin_extrato_bancario_conta_fitid;
      DROP INDEX IF EXISTS uq_ia_configs_provider;
      DROP INDEX IF EXISTS uq_fin_config_propostas_ativa;
    `);
    const tabelas = (
      (await queryRunner.query(`
        SELECT t.table_name FROM information_schema.tables t
         WHERE t.table_schema = current_schema() AND t.table_type = 'BASE TABLE'
           AND NOT EXISTS (SELECT 1 FROM information_schema.columns c
                            WHERE c.table_schema = t.table_schema
                              AND c.table_name = t.table_name AND c.column_name = 'tenant_id')`)) as {
        table_name: string;
      }[]
    ).map((r) => r.table_name);
    for (const t of TABELAS_COM_TENANT_ANTES.filter((x) =>
      tabelas.includes(x),
    )) {
      await queryRunner.query(
        `ALTER TABLE ${q(t)} ADD COLUMN tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE`,
      );
      if (dono)
        await queryRunner.query(`UPDATE ${q(t)} SET tenant_id = $1`, [dono]);
      await queryRunner.query(
        `CREATE INDEX IF NOT EXISTS ${q(`idx_${t}_tenant_id`)} ON ${q(t)} (tenant_id)`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_pessoas_tenant_documento ON pessoas (tenant_id, ${DOC})
        WHERE deleted_at IS NULL AND NOT documento_duplicado AND ${DOC_PREENCHIDO};
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_extrato_bancario_tenant_conta_fitid
        ON fin_extrato_bancario (tenant_id, conta_id, fitid) WHERE fitid IS NOT NULL;
      ALTER TABLE ia_configs ADD CONSTRAINT uq_ia_configs_tenant_provider UNIQUE (tenant_id, provider);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_config_propostas_tenant
        ON fin_config_propostas (tenant_id) WHERE deleted_at IS NULL;
      ALTER TABLE whatsapp_configs ADD CONSTRAINT whatsapp_configs_tenant_id_key UNIQUE (tenant_id);
    `);
  }
}

/** Tabelas que tinham tenant_id antes desta migration (para o down). */
const TABELAS_COM_TENANT_ANTES = [
  'advogados',
  'advogados_contrarios',
  'agenda_geral',
  'agendas_atendimento',
  'atendimentos',
  'banco_horas',
  'cliente_contratos',
  'configuracoes_folha',
  'contas_financeiras',
  'cronometros',
  'documentos_digitalizados',
  'documentos_registrados',
  'documentos_templates',
  'empresas',
  'escritorios',
  'estrutura_dre',
  'estrutura_organizacional',
  'fin_boletos',
  'fin_cobranca_historico_contatos',
  'fin_cobranca_negociacoes',
  'fin_cobranca_tarefas',
  'fin_cobranca_textos_notificacao',
  'fin_cobrancas',
  'fin_config_boletos',
  'fin_config_comissoes',
  'fin_config_propostas',
  'fin_contratos',
  'fin_despesas',
  'fin_despesas_itens',
  'fin_despesas_parcelas',
  'fin_estoque_movimentacoes',
  'fin_extrato_bancario',
  'fin_modelos_notas',
  'fin_proposta_itens',
  'fin_propostas',
  'fin_rascunhos',
  'fin_rascunhos_itens',
  'fin_rascunhos_parcelas',
  'fin_receitas',
  'fin_receitas_itens',
  'fin_receitas_parcelas',
  'fin_registros_cobranca',
  'fin_titulos_cobranca',
  'fin_unidades_cobranca',
  'fin_unidades_cobranca_contatos',
  'fluxos_tarefas',
  'formas_pagamento',
  'grupo_economico_integrantes',
  'ia_configs',
  'impostos',
  'modulos_exclusivos',
  'pessoa_contatos',
  'pessoa_documentos',
  'pessoa_grupos',
  'pessoas',
  'plano_contas',
  'produtos',
  'servicos',
  'smtp_configs',
  'tarefas',
  'tarefas_documentos',
  'tarefas_ocorrencias',
  'taxas',
  'whatsapp_configs',
  'whatsapp_logs',
];
