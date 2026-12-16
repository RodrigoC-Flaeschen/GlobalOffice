import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 5 (parte 2): pré-participantes e tarefas vinculadas.
 *
 *   jur_pre_participantes    partes que os robôs encontram nas publicações e que ainda
 *                            não estão cadastradas; a pessoa decide se viram cliente,
 *                            parte contrária, advogado, advogado contrário ou se descarta
 *   jur_tarefas_vinculadas   texto que, ao aparecer numa publicação (menu Diários) ou num
 *                            andamento (menu Processual), dispara um fluxo de tarefas do
 *                            Administrativo. Cada menu tem o seu cadastro (coluna origem).
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoPreParticipantesTarefas1737000000150 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_pre_participantes (
        id SERIAL PRIMARY KEY,
        publicacao_id INT NULL REFERENCES jur_publicacoes(id) ON DELETE SET NULL,
        processo_id INT NULL REFERENCES jur_processos(id) ON DELETE SET NULL,
        nome VARCHAR(300) NOT NULL,
        documento VARCHAR(20) NULL,
        tipo VARCHAR(100) NULL,          -- como saiu: Réu, Requerente, Reclamante...
        situacao VARCHAR(12) NOT NULL DEFAULT 'pendente'
          CHECK (situacao IN ('pendente', 'cadastrado', 'descartado')),
        destino VARCHAR(20) NULL
          CHECK (destino IN ('cliente', 'adverso', 'advogado', 'advogado-contrario')),
        destino_id INT NULL,             -- pessoa, advogado ou advogado contrário
        resolvido_em TIMESTAMPTZ NULL,
        resolvido_por UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_pre_participantes_situacao ON jur_pre_participantes (situacao) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_pre_participantes_processo ON jur_pre_participantes (processo_id)`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_tarefas_vinculadas (
        id SERIAL PRIMARY KEY,
        origem VARCHAR(10) NOT NULL CHECK (origem IN ('processo', 'publicacao')),
        texto VARCHAR(1000) NOT NULL,
        fluxo_id INT NOT NULL REFERENCES fluxos_tarefas(id) ON DELETE CASCADE,
        pesquisa VARCHAR(8) NOT NULL DEFAULT 'parcial'
          CHECK (pesquisa IN ('todas', 'parcial', 'exato')),
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_tarefas_vinculadas ON jur_tarefas_vinculadas (origem, lower(texto), fluxo_id) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_tarefas_vinculadas`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_pre_participantes`);
  }
}
