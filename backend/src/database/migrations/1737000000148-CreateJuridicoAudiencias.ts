import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 4: audiências.
 *
 *   jur_prepostos               quem representa o cliente na audiência
 *   jur_audiencias              audiência do processo (data, AR, tipo, advogado
 *                               designado, preposto, providências, relatório)
 *   jur_audiencia_testemunhas   testemunhas da audiência (nome, e-mail, telefone)
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoAudiencias1737000000148 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_prepostos (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(150) NOT NULL,
        cpf VARCHAR(11) NULL, -- só os números
        rg VARCHAR(20) NULL,
        endereco VARCHAR(200) NULL,
        numero VARCHAR(20) NULL,
        bairro VARCHAR(100) NULL,
        cidade VARCHAR(100) NULL,
        uf CHAR(2) NULL,
        cep VARCHAR(8) NULL,
        fone VARCHAR(20) NULL,
        celular VARCHAR(20) NULL,
        email VARCHAR(200) NULL,
        data_nascimento DATE NULL,
        observacao TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS ux_jur_prepostos_cpf
        ON jur_prepostos (cpf) WHERE deleted_at IS NULL AND cpf IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_audiencias (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        data DATE NOT NULL,
        horario TIME NOT NULL,
        data_ar DATE NULL,
        horario_ar TIME NULL,
        tipo_id INT NOT NULL REFERENCES tabelas_itens(id) ON DELETE RESTRICT,
        advogado_id INT NULL REFERENCES advogados(id) ON DELETE SET NULL,
        operador_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        preposto_id INT NULL REFERENCES jur_prepostos(id) ON DELETE SET NULL,
        prazo_id INT NULL REFERENCES jur_prazos(id) ON DELETE SET NULL,
        cor VARCHAR(10) NULL,
        providencias TEXT NULL,
        realizada_por UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        relatorio TEXT NULL,
        created_by UUID NULL, -- quem gravou (sem FK: a Qualidata grava do banco central)
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_audiencias_data
        ON jur_audiencias (data, horario) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_audiencias_processo
        ON jur_audiencias (processo_id) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_audiencias_advogado
        ON jur_audiencias (advogado_id, data) WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_audiencia_testemunhas (
        id SERIAL PRIMARY KEY,
        audiencia_id INT NOT NULL REFERENCES jur_audiencias(id) ON DELETE CASCADE,
        nome VARCHAR(150) NOT NULL,
        email VARCHAR(200) NULL,
        telefone VARCHAR(20) NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS ix_jur_audiencia_testemunhas
        ON jur_audiencia_testemunhas (audiencia_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_audiencia_testemunhas`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_audiencias`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_prepostos`);
  }
}
