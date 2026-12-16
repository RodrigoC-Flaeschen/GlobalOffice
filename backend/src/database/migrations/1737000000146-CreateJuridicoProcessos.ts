import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 2: cadastro de processos.
 *
 *   jur_processos            dados do processo (aba "Cadastro do processo" e "Valores")
 *   jur_processo_partes      clientes e partes contrárias (polo = cliente | contraria)
 *   jur_processo_advogados   advogados do escritório no processo
 *   jur_config_campos_processo  rótulo e visibilidade de cada campo do cadastro
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS. O processo tem exclusão
 * lógica; partes e advogados são vínculos e saem de verdade.
 * As listas auxiliares (ação, matéria, situação...) apontam para tabelas_itens; o
 * serviço confere se o item é do tipo certo.
 */
export class CreateJuridicoProcessos1737000000146 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_processos (
        id SERIAL PRIMARY KEY,
        pasta VARCHAR(30) NULL,
        numero VARCHAR(50) NULL,
        tipo VARCHAR(15) NOT NULL DEFAULT 'judicial'
          CHECK (tipo IN ('judicial', 'administrativa')),
        captura_robo BOOLEAN NOT NULL DEFAULT true,
        origem VARCHAR(10) NOT NULL DEFAULT 'interno' CHECK (origem IN ('interno', 'api')),
        grupo_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        foro_id INT NULL REFERENCES jur_foros(id) ON DELETE SET NULL,
        acao_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        cidade_origem VARCHAR(100) NULL,
        uf CHAR(2) NULL,
        advogado_contrario_id INT NULL REFERENCES advogados_contrarios(id) ON DELETE SET NULL,
        relator_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        materia_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        gestor_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        execucao_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        situacao_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        classificacao_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        area_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        objeto TEXT NULL,
        observacoes TEXT NULL,
        data_protocolo DATE NULL,
        data_ajuizamento DATE NULL,
        data_distribuicao DATE NULL,
        data_contestacao DATE NULL,
        data_transito_julgado DATE NULL,
        data_encerramento DATE NULL,
        opcao VARCHAR(10) NULL CHECK (opcao IN ('individual', 'coletivo')),
        nivel VARCHAR(10) NULL CHECK (nivel IN ('originario', 'recurso')),
        valor_causa NUMERIC(15,2) NULL,
        data_valor_causa DATE NULL,
        valor_liquidacao NUMERIC(15,2) NULL,
        data_valor_liquidacao DATE NULL,
        valor_arbitrado NUMERIC(15,2) NULL,
        data_valor_arbitrado DATE NULL,
        sucumbencia NUMERIC(15,2) NULL,
        numero_alvara VARCHAR(50) NULL,
        data_alvara DATE NULL,
        honorarios_periciais NUMERIC(15,2) NULL,
        honorarios_advocaticios NUMERIC(15,2) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    // Pasta e número não se repetem entre processos ativos (o número compara só os dígitos).
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_processos_pasta
        ON jur_processos (lower(pasta)) WHERE deleted_at IS NULL AND pasta IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_processos_numero
        ON jur_processos ((regexp_replace(numero, '[^0-9A-Za-z]', '', 'g')))
        WHERE deleted_at IS NULL AND numero IS NOT NULL
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_processos_foro ON jur_processos (foro_id) WHERE deleted_at IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_processo_partes (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        polo VARCHAR(10) NOT NULL CHECK (polo IN ('cliente', 'contraria')),
        pessoa_id INT NOT NULL REFERENCES pessoas(id),
        qualificacao_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        efetivado BOOLEAN NOT NULL DEFAULT false,
        principal BOOLEAN NOT NULL DEFAULT false,
        valor_causa NUMERIC(15,2) NULL,
        data_valor_causa DATE NULL,
        valor_economico NUMERIC(15,2) NULL,
        data_valor_economico DATE NULL,
        data_entrega_documentacao DATE NULL,
        observacoes TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (processo_id, polo, pessoa_id)
      )
    `);
    // Um participante principal por polo (é ele que aparece nas listas).
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_processo_partes_principal
        ON jur_processo_partes (processo_id, polo) WHERE principal
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_processo_partes_pessoa ON jur_processo_partes (pessoa_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_processo_advogados (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        advogado_id INT NOT NULL REFERENCES advogados(id),
        classificacao VARCHAR(12) NOT NULL DEFAULT 'titular'
          CHECK (classificacao IN ('titular', 'adjunto', 'assistente', 'revisor', 'estagiario')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (processo_id, advogado_id)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_config_campos_processo (
        campo VARCHAR(40) PRIMARY KEY,
        rotulo VARCHAR(40) NULL,
        visivel BOOLEAN NOT NULL DEFAULT true,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_config_campos_processo`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_processo_advogados`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_processo_partes`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_processos`);
  }
}
