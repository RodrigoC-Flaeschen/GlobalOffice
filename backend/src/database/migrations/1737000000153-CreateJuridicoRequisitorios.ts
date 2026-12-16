import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 8: RPV / Precatórios (requisitórios de pagamento dos processos).
 *
 *   jur_requisitorios           o requisitório: tipo (RPV, precatório, alvará, a definir),
 *                               situação, nº da requisição, valor, executor (quem vai
 *                               levantar o valor), documento vinculado, alvará (publicação
 *                               do DJEN) e a baixa (valor levantado)
 *   jur_requisitorios_eventos   histórico: cada mudança de situação, baixa ou e-mail, feita
 *                               na tela ou pelos robôs (fonte)
 *
 * Também acrescenta o item "RPV / Precatórios" ao menu do Jurídico (Processual) no
 * "Menu do Sistema" salvo, que só existe no banco central.
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
const ITEM_MENU = `[{"key":"rpv-precatorios","label":"RPV / Precatórios","subgroup":"Processual"}]`;

export class CreateJuridicoRequisitorios1737000000153 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_requisitorios (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        cliente_id INT NULL REFERENCES pessoas(id) ON DELETE SET NULL,
        tipo VARCHAR(12) NOT NULL DEFAULT 'a-definir'
          CHECK (tipo IN ('rpv', 'precatorio', 'alvara', 'a-definir')),
        situacao VARCHAR(25) NOT NULL DEFAULT 'expedicao-determinada'
          CHECK (situacao IN ('expedicao-determinada', 'expedido', 'enviado-tribunal', 'retificado',
                              'suspenso', 'disponivel', 'alvara', 'cancelado')),
        data_situacao DATE NOT NULL,
        data_expedicao DATE NULL,
        numero_requisicao VARCHAR(60) NULL,
        valor NUMERIC(15,2) NULL,
        -- true quando o robô achou o requisitório mas a informação ainda não foi confirmada
        indicio BOOLEAN NOT NULL DEFAULT false,
        executor_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        observacao TEXT NULL,
        documento_nome VARCHAR(255) NULL,
        documento_path VARCHAR(255) NULL,
        documento_mime VARCHAR(100) NULL,
        documento_size INT NULL,
        alvara_publicacao_id INT NULL REFERENCES jur_publicacoes(id) ON DELETE SET NULL,
        -- baixa: o valor foi levantado
        data_baixa DATE NULL,
        valor_levantado NUMERIC(15,2) NULL,
        observacao_baixa TEXT NULL,
        baixa_por UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        data_ultimo_email TIMESTAMPTZ NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_requisitorios_processo ON jur_requisitorios (processo_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_requisitorios_situacao ON jur_requisitorios (situacao, data_situacao) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_requisitorios_executor ON jur_requisitorios (executor_id) WHERE deleted_at IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_requisitorios_eventos (
        id SERIAL PRIMARY KEY,
        requisitorio_id INT NOT NULL REFERENCES jur_requisitorios(id) ON DELETE CASCADE,
        data DATE NOT NULL,
        evento VARCHAR(25) NOT NULL,          -- situação nova, baixa, email...
        descricao TEXT NULL,
        fonte VARCHAR(30) NOT NULL DEFAULT 'manual',
        publicacao_id INT NULL REFERENCES jur_publicacoes(id) ON DELETE SET NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_requisitorios_eventos_req ON jur_requisitorios_eventos (requisitorio_id, data)`,
    );

    // Menu do Sistema salvo (banco central; nos bancos dos clientes não há linha).
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{juridico}', (valor->'juridico') || $1::jsonb), updated_at = now()
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'juridico') = 'array'
          AND NOT (valor->'juridico') @> '[{"key":"rpv-precatorios"}]'`,
      [ITEM_MENU],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{juridico}',
                COALESCE((SELECT jsonb_agg(i) FROM jsonb_array_elements(valor->'juridico') i
                           WHERE i->>'key' <> 'rpv-precatorios'), '[]'::jsonb))
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'juridico') = 'array'`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS jur_requisitorios_eventos`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_requisitorios`);
  }
}
