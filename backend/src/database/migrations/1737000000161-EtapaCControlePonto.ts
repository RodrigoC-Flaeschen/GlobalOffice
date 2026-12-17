import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa C do alinhamento com o sistema antigo: Controle de ponto (Administrativo).
 *
 *   ponto_grades      grades de horários: até 3 turnos, tolerância e trabalho extra aos
 *                     sábados, domingos e feriados. O usuário guarda o título da grade
 *                     (users.grade_horario), como já fazia.
 *   ponto_config      uma linha: local do escritório (latitude/longitude e raio) e o que
 *                     fazer com a batida fora da grade ou do local.
 *   ponto_registros   as batidas (feitas pelo botão "Registrar ponto" ou incluídas no ajuste)
 *   ponto_abonos      turno abonado de um dia, com o tipo de abono
 *
 * As grades que já existiam (tabela "grades-horario" e nomes usados nos usuários) viram
 * grades sem turnos, para serem completadas na tela nova.
 * Também acrescenta o grupo "Controle de Ponto" ao menu do Administrativo no
 * "Menu do Sistema" salvo, que só existe no banco central.
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
const ITENS_MENU = JSON.stringify([
  {
    key: 'ponto-consulta',
    label: 'Consulta Ponto',
    subgroup: 'Controle de Ponto',
  },
  {
    key: 'ponto-ajustes',
    label: 'Ajustes e Abonos',
    subgroup: 'Controle de Ponto',
  },
  {
    key: 'grade-horarios',
    label: 'Grade de Horários',
    subgroup: 'Controle de Ponto',
  },
  {
    key: 'ponto-config',
    label: 'Configurações de Ponto',
    subgroup: 'Controle de Ponto',
  },
]);

export class EtapaCControlePonto1737000000161 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ponto_grades (
        id SERIAL PRIMARY KEY,
        titulo VARCHAR(100) NOT NULL UNIQUE,
        turnos JSONB NOT NULL DEFAULT '[]'::jsonb,
        tolerancia_min SMALLINT NOT NULL DEFAULT 10,
        extra_sabado BOOLEAN NOT NULL DEFAULT FALSE,
        extra_domingo BOOLEAN NOT NULL DEFAULT FALSE,
        extra_feriado BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ponto_config (
        id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        latitude NUMERIC(10,7) NULL,
        longitude NUMERIC(10,7) NULL,
        raio_metros INTEGER NOT NULL DEFAULT 200,
        regra_fora VARCHAR(12) NOT NULL DEFAULT 'permite'
          CHECK (regra_fora IN ('permite', 'bloqueia', 'autorizacao')),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ponto_registros (
        id SERIAL PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        data_hora TIMESTAMPTZ NOT NULL,
        latitude NUMERIC(10,7) NULL,
        longitude NUMERIC(10,7) NULL,
        origem VARCHAR(10) NOT NULL DEFAULT 'batida' CHECK (origem IN ('batida', 'ajuste')),
        situacao VARCHAR(10) NOT NULL DEFAULT 'valida'
          CHECK (situacao IN ('valida', 'pendente', 'recusada')),
        motivo TEXT NULL,
        alterado_por UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_ponto_registros_user ON ponto_registros (user_id, data_hora) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_ponto_registros_pendentes ON ponto_registros (situacao) WHERE deleted_at IS NULL AND situacao = 'pendente'`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ponto_abonos (
        id SERIAL PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        data DATE NOT NULL,
        turno SMALLINT NOT NULL CHECK (turno BETWEEN 1 AND 3),
        tipo_abono VARCHAR(300) NOT NULL,
        observacao TEXT NULL,
        created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (user_id, data, turno)
      )
    `);

    // Grades que já existiam: na tabela auxiliar e nos usuários.
    await queryRunner.query(`
      INSERT INTO ponto_grades (titulo)
      SELECT DISTINCT LEFT(TRIM(descricao), 100) FROM tabelas_itens
       WHERE tipo = 'grades-horario' AND deleted_at IS NULL AND TRIM(descricao) <> ''
      ON CONFLICT (titulo) DO NOTHING
    `);
    await queryRunner.query(`
      INSERT INTO ponto_grades (titulo)
      SELECT DISTINCT LEFT(TRIM(grade_horario), 100) FROM users
       WHERE grade_horario IS NOT NULL AND TRIM(grade_horario) <> ''
      ON CONFLICT (titulo) DO NOTHING
    `);

    // Menu do Sistema salvo (banco central; nos bancos dos clientes não há linha).
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{administrativo}', (valor->'administrativo') || $1::jsonb), updated_at = now()
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'administrativo') = 'array'
          AND NOT (valor->'administrativo') @> '[{"key":"ponto-consulta"}]'`,
      [ITENS_MENU],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{administrativo}',
                COALESCE((SELECT jsonb_agg(i) FROM jsonb_array_elements(valor->'administrativo') i
                           WHERE i->>'key' NOT IN ('ponto-consulta', 'ponto-ajustes', 'grade-horarios', 'ponto-config')),
                         '[]'::jsonb))
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'administrativo') = 'array'`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS ponto_abonos`);
    await queryRunner.query(`DROP TABLE IF EXISTS ponto_registros`);
    await queryRunner.query(`DROP TABLE IF EXISTS ponto_config`);
    await queryRunner.query(`DROP TABLE IF EXISTS ponto_grades`);
  }
}
