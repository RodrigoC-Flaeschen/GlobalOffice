import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 5: publicações dos Diários.
 *
 *   jur_publicacoes              publicações capturadas pelos robôs (ou incluídas à mão),
 *                                com as etapas de trabalho: recente, analisada, conferida
 *                                e baixada
 *   jur_publicacao_ocorrencias   histórico do que foi feito em cada publicação
 *   jur_diarios_listas           destaques (palavras realçadas) e exceções de órgãos e
 *                                varas (publicações que o Gestor ignora)
 *   jur_diarios_credenciados     advogados cujos nomes os robôs pesquisam, e quem recebe
 *                                as publicações por e-mail
 *   jur_diarios_config           configuração dos robôs (uma linha só)
 *   jur_prazos.publicacao_id     publicação que originou o prazo
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoPublicacoes1737000000149 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_publicacoes (
        id SERIAL PRIMARY KEY,
        processo_id INT NULL REFERENCES jur_processos(id) ON DELETE SET NULL,
        advogado_id INT NULL REFERENCES advogados(id) ON DELETE SET NULL,
        advogado VARCHAR(500) NULL,     -- nome pesquisado no diário
        oab VARCHAR(30) NULL,
        diario VARCHAR(200) NULL,
        edicao VARCHAR(50) NULL,
        pagina_inicial VARCHAR(20) NULL,
        pagina_final VARCHAR(20) NULL,
        data_publicacao DATE NOT NULL,
        data_divulgacao DATE NULL,
        numero_processo VARCHAR(40) NULL, -- como saiu na publicação
        cidade VARCHAR(200) NULL,
        uf CHAR(2) NULL,
        orgao VARCHAR(200) NULL,
        vara VARCHAR(200) NULL,
        cabecalho TEXT NULL,
        conteudo TEXT NOT NULL,
        codigo VARCHAR(200) NULL,       -- identificador no robô, evita repetir
        origem VARCHAR(10) NOT NULL DEFAULT 'manual'
          CHECK (origem IN ('manual', 'robo', 'djen')),
        palavra_chave VARCHAR(1000) NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'recente'
          CHECK (status IN ('recente', 'analisada', 'conferida', 'baixada')),
        lida BOOLEAN NOT NULL DEFAULT false,
        analisada_em TIMESTAMPTZ NULL,
        analisada_por UUID NULL,
        conferida_em TIMESTAMPTZ NULL,
        conferida_por UUID NULL,
        baixada_em TIMESTAMPTZ NULL,
        baixada_por UUID NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_jur_publicacoes_codigo
        ON jur_publicacoes (codigo) WHERE codigo IS NOT NULL AND deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_publicacoes_data
        ON jur_publicacoes (data_publicacao DESC, status) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_publicacoes_processo
        ON jur_publicacoes (processo_id) WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_publicacao_ocorrencias (
        id SERIAL PRIMARY KEY,
        publicacao_id INT NOT NULL REFERENCES jur_publicacoes(id) ON DELETE CASCADE,
        ocorrencia VARCHAR(200) NOT NULL,
        observacao TEXT NULL,
        usuario_id UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_publicacao_ocorrencias
        ON jur_publicacao_ocorrencias (publicacao_id, created_at)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_diarios_listas (
        id SERIAL PRIMARY KEY,
        tipo VARCHAR(20) NOT NULL
          CHECK (tipo IN ('destaque', 'excecao-orgao', 'excecao-vara')),
        texto VARCHAR(200) NOT NULL,
        advogado VARCHAR(200) NULL,     -- só na exceção de vara
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_jur_diarios_listas
        ON jur_diarios_listas (tipo, lower(texto), lower(COALESCE(advogado, '')))
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_diarios_credenciados (
        id SERIAL PRIMARY KEY,
        advogado_id INT NOT NULL REFERENCES advogados(id) ON DELETE CASCADE,
        email_alternativo VARCHAR(200) NULL,
        titular BOOLEAN NOT NULL DEFAULT false,
        chaves_envio TEXT[] NOT NULL DEFAULT '{}',
        chaves_bloqueio TEXT[] NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_jur_diarios_credenciados
        ON jur_diarios_credenciados (advogado_id) WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_diarios_config (
        id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        cadastrar_processos BOOLEAN NOT NULL DEFAULT true,
        captura_datajud BOOLEAN NOT NULL DEFAULT true,
        captura_djen BOOLEAN NOT NULL DEFAULT true,
        chave_busca_djen VARCHAR(10) NOT NULL DEFAULT 'advogado'
          CHECK (chave_busca_djen IN ('advogado', 'parte')),
        ia_prazos BOOLEAN NOT NULL DEFAULT false,
        updated_by UUID NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      ALTER TABLE jur_prazos
        ADD COLUMN IF NOT EXISTS publicacao_id INT NULL
          REFERENCES jur_publicacoes(id) ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_prazos_publicacao
        ON jur_prazos (publicacao_id) WHERE publicacao_id IS NOT NULL AND deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS ix_jur_prazos_publicacao`);
    await queryRunner.query(
      `ALTER TABLE jur_prazos DROP COLUMN IF EXISTS publicacao_id`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS jur_diarios_config`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_diarios_credenciados`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_diarios_listas`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_publicacao_ocorrencias`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_publicacoes`);
  }
}
