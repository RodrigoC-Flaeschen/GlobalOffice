import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa F (parte sem banco):
 * - fin_autorizacoes_gerente: registro de cada alteração de valor de boleto autorizada
 *   por um gerente (quem pediu, quem autorizou, valor anterior e novo).
 * - fin_planos_asaas: planos de cobrança ASAAS por módulo e modalidade, ligados a um
 *   serviço do cadastro, com descrição comercial. Por enquanto só o cadastro; a
 *   comunicação com a ASAAS vem depois.
 * - Item "Configurar ASAAS" no menu Configurações (junto de Configurar Boletos), no Menu
 *   do Sistema salvo no banco central; aparece para quem tem o Financeiro.
 * Tabelas sem tenant_id: cada cliente tem o próprio banco.
 */
const ITEM = JSON.stringify([
  {
    key: 'config-asaas',
    label: 'Configurar ASAAS',
    sistemas: ['financeiro'],
    subgroup: 'Configurações',
  },
]);

export class EtapaFCobranca1737000000165 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_autorizacoes_gerente (
        id SERIAL PRIMARY KEY,
        acao VARCHAR(40) NOT NULL,
        referencia_id INT NOT NULL,
        valor_anterior NUMERIC(14,2) NULL,
        valor_novo NUMERIC(14,2) NULL,
        solicitado_por UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        autorizado_por UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fin_autorizacoes_referencia ON fin_autorizacoes_gerente (acao, referencia_id)`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_planos_asaas (
        id SERIAL PRIMARY KEY,
        modulo VARCHAR(30) NOT NULL,
        modalidade VARCHAR(30) NOT NULL,
        servico_id INT NULL REFERENCES servicos(id) ON DELETE SET NULL,
        descricao_comercial TEXT NULL,
        ativo BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_fin_planos_asaas_modulo_modalidade
         ON fin_planos_asaas (modulo, modalidade) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{configuracoes}', (valor->'configuracoes') || $1::jsonb), updated_at = now()
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'configuracoes') = 'array'
          AND NOT (valor->'configuracoes') @> '[{"key":"config-asaas"}]'`,
      [ITEM],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{configuracoes}',
                COALESCE((SELECT jsonb_agg(i) FROM jsonb_array_elements(valor->'configuracoes') i
                           WHERE i->>'key' <> 'config-asaas'), '[]'::jsonb))
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'configuracoes') = 'array'`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS fin_planos_asaas`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_autorizacoes_gerente`);
  }
}
