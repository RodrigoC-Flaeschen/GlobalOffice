import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa D: CRM no Administrativo (módulo exclusivo, recurso 'crm' em tenant_features).
 * - crm_estagios: colunas do funil (nome, cor, ordem, ativo e se encerra como
 *   contratado ou perdido). Os oito estágios do sistema antigo são criados pelo próprio
 *   CRM na primeira vez que o funil é aberto (o banco de um cliente novo nasce vazio).
 * - crm_leads: potenciais clientes, com responsável, estágio, próximo contato, motivo
 *   de perda e a pessoa criada ao converter em cliente.
 * - crm_contatos: histórico de contatos de cada lead.
 * - crm_mensagens: mensagens padrão para WhatsApp e e-mail.
 * - crm_config (uma linha): chave do formulário do site e quem recebe os leads que
 *   chegam sozinhos (responsável padrão ou rodízio). crm_leads.dados_formulario guarda,
 *   cifrado, o que a pessoa escreveu no formulário.
 * Tabelas sem tenant_id: cada cliente tem o próprio banco. O recurso não nasce ligado:
 * a Qualidata liga em "Módulos exclusivos" para quem contratar.
 */
const ITENS_MENU = JSON.stringify([
  { key: 'crm-leads', label: 'Leads e CRM', subgroup: 'CRM' },
  { key: 'crm-redes', label: 'Redes Sociais', subgroup: 'CRM' },
  { key: 'crm-mensagens', label: 'Mensagens Padrão', subgroup: 'CRM' },
]);

export class EtapaDCrm1737000000162 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS crm_estagios (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE,
        cor VARCHAR(9) NOT NULL DEFAULT '#64748b',
        ordem SMALLINT NOT NULL DEFAULT 0,
        ativo BOOLEAN NOT NULL DEFAULT true,
        fechamento VARCHAR(10) NULL CHECK (fechamento IN ('contratado', 'perdido')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS crm_leads (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(200) NOT NULL,
        tipo VARCHAR(2) NOT NULL DEFAULT 'pf' CHECK (tipo IN ('pf', 'pj')),
        cpf_cnpj VARCHAR(20) NULL,
        celular VARCHAR(20) NULL,
        email VARCHAR(200) NULL,
        origem VARCHAR(60) NULL,
        indicado_por VARCHAR(200) NULL,
        area_interesse VARCHAR(100) NULL,
        necessidade TEXT NULL,
        valor_estimado NUMERIC(14,2) NULL,
        responsavel_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        estagio_id INT NOT NULL REFERENCES crm_estagios(id),
        proximo_contato DATE NULL,
        proxima_acao VARCHAR(200) NULL,
        motivo_perda VARCHAR(100) NULL,
        observacao_perda TEXT NULL,
        fechado_em TIMESTAMPTZ NULL,
        pessoa_id INT NULL REFERENCES pessoas(id) ON DELETE SET NULL,
        dados_formulario TEXT NULL,
        created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_crm_leads_estagio ON crm_leads (estagio_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_crm_leads_responsavel ON crm_leads (responsavel_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_crm_leads_proximo ON crm_leads (proximo_contato) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS crm_contatos (
        id SERIAL PRIMARY KEY,
        lead_id INT NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
        tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('anotacao', 'ligacao', 'whatsapp', 'email', 'reuniao')),
        texto TEXT NOT NULL,
        user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_crm_contatos_lead ON crm_contatos (lead_id, created_at)`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS crm_mensagens (
        id SERIAL PRIMARY KEY,
        titulo VARCHAR(100) NOT NULL UNIQUE,
        texto TEXT NOT NULL,
        assinatura TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS crm_config (
        id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        distribuicao VARCHAR(10) NOT NULL DEFAULT 'fixo' CHECK (distribuicao IN ('fixo', 'rodizio')),
        responsavel_padrao_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        rodizio UUID[] NOT NULL DEFAULT '{}',
        ultimo_rodizio_id UUID NULL,
        site_url VARCHAR(200) NULL,
        site_chave_hash VARCHAR(64) NULL,
        site_chave_em TIMESTAMPTZ NULL,
        site_recebidos INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    // Menu do Sistema salvo (banco central; nos bancos dos clientes não há linha).
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{administrativo}', (valor->'administrativo') || $1::jsonb), updated_at = now()
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'administrativo') = 'array'
          AND NOT (valor->'administrativo') @> '[{"key":"crm-leads"}]'`,
      [ITENS_MENU],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{administrativo}',
                COALESCE((SELECT jsonb_agg(i) FROM jsonb_array_elements(valor->'administrativo') i
                           WHERE i->>'key' NOT IN ('crm-leads', 'crm-redes', 'crm-mensagens')),
                         '[]'::jsonb))
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'administrativo') = 'array'`,
    );
    // O recurso ligado em "Módulos exclusivos" (banco central e espelho nos clientes).
    await queryRunner.query(`
      DO $$ BEGIN
        IF to_regclass('tenant_features') IS NOT NULL THEN
          DELETE FROM tenant_features WHERE feature_key = 'crm';
        END IF;
      END $$`);
    await queryRunner.query(`DROP TABLE IF EXISTS crm_config`);
    await queryRunner.query(`DROP TABLE IF EXISTS crm_mensagens`);
    await queryRunner.query(`DROP TABLE IF EXISTS crm_contatos`);
    await queryRunner.query(`DROP TABLE IF EXISTS crm_leads`);
    await queryRunner.query(`DROP TABLE IF EXISTS crm_estagios`);
  }
}
