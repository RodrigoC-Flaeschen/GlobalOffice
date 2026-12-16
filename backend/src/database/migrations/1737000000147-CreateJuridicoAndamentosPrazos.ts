import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 3: andamentos e prazos do processo.
 *
 *   jur_andamentos  o que aconteceu no processo (data, texto, despacho, fonte, cor)
 *   jur_prazos      prazos judiciais (data inicial, dias úteis, prazo fatal, executor,
 *                   compromisso, cumprimento)
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS. As duas têm exclusão
 * lógica e saem junto com o processo se ele for apagado de verdade.
 */
export class CreateJuridicoAndamentosPrazos1737000000147 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_andamentos (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        data DATE NOT NULL,
        horario TIME NULL,
        andamento TEXT NOT NULL,
        detalhamento TEXT NULL,
        despacho TEXT NULL,
        fonte VARCHAR(200) NULL,
        cor VARCHAR(10) NOT NULL DEFAULT 'preto'
          CHECK (cor IN ('preto', 'vermelho', 'azul', 'verde')),
        origem VARCHAR(10) NOT NULL DEFAULT 'manual'
          CHECK (origem IN ('manual', 'robo', 'djen')),
        lido BOOLEAN NOT NULL DEFAULT true,
        codigo_cnj VARCHAR(20) NULL,
        created_by UUID NULL, -- quem gravou (sem FK: a Qualidata grava do banco central)
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_andamentos_processo
        ON jur_andamentos (processo_id, data DESC, horario DESC)
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_prazos (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        data_inicial DATE NULL,
        dias INT NULL CHECK (dias IS NULL OR dias BETWEEN 0 AND 999),
        prazo_fatal DATE NOT NULL,
        horario_fatal TIME NULL,
        prazo_desejado DATE NULL,
        horario_desejado TIME NULL,
        executor_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        compromisso_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        cor VARCHAR(10) NULL,
        detalhamento TEXT NULL,
        cumprido_em DATE NULL,
        cumprimento_obs TEXT NULL,
        created_by UUID NULL, -- quem gravou (sem FK: a Qualidata grava do banco central)
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL,
        CHECK (data_inicial IS NULL OR prazo_fatal >= data_inicial)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_prazos_fatal
        ON jur_prazos (prazo_fatal) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_prazos_processo
        ON jur_prazos (processo_id) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_prazos_executor
        ON jur_prazos (executor_id, prazo_fatal) WHERE deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_prazos`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_andamentos`);
  }
}
