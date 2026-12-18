import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa G (Comunicação):
 * - chat_mensagens: Global Chat, mensagens entre usuários do mesmo cliente.
 * - empresa_socios: quadro societário da empresa, com o nome usado para buscar as
 *   publicações no DJEN e o e-mail que recebe essas publicações.
 * - Agenda: link da reunião virtual (agenda geral e agenda do atendimento).
 * - zoom_config: dados da conta ZOOM do cliente para criar a reunião pela API.
 * - Item "Configurar ZOOM" no menu Configurações (Menu do Sistema, banco central).
 * Tabelas sem tenant_id: cada cliente tem o próprio banco.
 */
const ITEM = JSON.stringify([
  {
    key: 'zoom-config',
    label: 'Configurar ZOOM',
    sistemas: ['administrativo'],
  },
]);

export class EtapaGComunicacao1737000000166 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS chat_mensagens (
        id SERIAL PRIMARY KEY,
        de_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        para_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        texto VARCHAR(2000) NOT NULL,
        lida_em TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_chat_conversa ON chat_mensagens (de_id, para_id, id DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_chat_nao_lidas ON chat_mensagens (para_id) WHERE lida_em IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS empresa_socios (
        id SERIAL PRIMARY KEY,
        empresa_id INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
        nome VARCHAR(200) NOT NULL,
        nome_busca VARCHAR(200) NULL,
        cpf VARCHAR(11) NULL,
        email VARCHAR(200) NULL,
        buscar_djen BOOLEAN NOT NULL DEFAULT false,
        ativo BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_empresa_socios_empresa ON empresa_socios (empresa_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_empresa_socios_cpf ON empresa_socios (empresa_id, cpf)
         WHERE deleted_at IS NULL AND cpf IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE agenda_geral ADD COLUMN IF NOT EXISTS link_reuniao VARCHAR(500) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE agendas_atendimento ADD COLUMN IF NOT EXISTS link_reuniao VARCHAR(500) NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS zoom_config (
        id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        account_id VARCHAR(100) NULL,
        client_id VARCHAR(100) NULL,
        client_secret TEXT NULL,
        ativo BOOLEAN NOT NULL DEFAULT false,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{configuracoes}', (valor->'configuracoes') || $1::jsonb), updated_at = now()
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'configuracoes') = 'array'
          AND NOT (valor->'configuracoes') @> '[{"key":"zoom-config"}]'`,
      [ITEM],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{configuracoes}',
                COALESCE((SELECT jsonb_agg(i) FROM jsonb_array_elements(valor->'configuracoes') i
                           WHERE i->>'key' <> 'zoom-config'), '[]'::jsonb))
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'configuracoes') = 'array'`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS zoom_config`);
    await queryRunner.query(
      `ALTER TABLE agendas_atendimento DROP COLUMN IF EXISTS link_reuniao`,
    );
    await queryRunner.query(
      `ALTER TABLE agenda_geral DROP COLUMN IF EXISTS link_reuniao`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS empresa_socios`);
    await queryRunner.query(`DROP TABLE IF EXISTS chat_mensagens`);
  }
}
