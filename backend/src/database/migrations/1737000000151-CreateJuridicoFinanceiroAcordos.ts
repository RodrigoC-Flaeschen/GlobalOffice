import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 7 (parte 1): financeiro do processo e acordos.
 *
 *   jur_lancamentos         débitos e créditos do processo (custas, depósitos, alvarás...):
 *                           valor previsto e valor realizado, com quem autorizou
 *   jur_acordos             acordo judicial do processo: registro, homologação (com a
 *                           sentença anexada) e as condições de pagamento. As parcelas
 *                           não ficam aqui: o acordo gera uma receita no Financeiro
 *                           (fin_receitas / fin_receitas_parcelas) e, se a forma for
 *                           boleto, os boletos (fin_boletos)
 *   jur_acordos_andamentos  histórico do acordo
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoFinanceiroAcordos1737000000151 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_lancamentos (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        tipo CHAR(1) NOT NULL CHECK (tipo IN ('D', 'C')),
        data_prevista DATE NOT NULL,
        valor_previsto NUMERIC(15,2) NOT NULL DEFAULT 0,
        tipo_movimento_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        observacoes TEXT NULL,
        data_realizado DATE NULL,
        valor_realizado NUMERIC(15,2) NULL,
        data_autorizacao DATE NULL,
        autorizado_por UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_lancamentos_processo ON jur_lancamentos (processo_id, data_prevista) WHERE deleted_at IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_acordos (
        id SERIAL PRIMARY KEY,
        processo_id INT NOT NULL REFERENCES jur_processos(id) ON DELETE CASCADE,
        devedor_id INT NULL REFERENCES pessoas(id) ON DELETE SET NULL,
        data_registro DATE NOT NULL,
        valor_inicial NUMERIC(15,2) NULL,
        valor_limite NUMERIC(15,2) NULL,
        fase_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        situacao_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        observacoes TEXT NULL,
        data_homologacao DATE NULL,
        valor_homologado NUMERIC(15,2) NULL,
        valor_indenizacao NUMERIC(15,2) NULL,
        valor_sucumbencia NUMERIC(15,2) NULL,
        sentenca_nome VARCHAR(255) NULL,
        sentenca_path VARCHAR(255) NULL,
        sentenca_mime VARCHAR(100) NULL,
        sentenca_size INT NULL,
        -- condições de pagamento
        servico_id INT NULL REFERENCES servicos(id) ON DELETE SET NULL,
        forma_pagamento_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        modelo_boleto_id INT NULL REFERENCES fin_config_boletos(id) ON DELETE SET NULL,
        escritorio_id INT NULL REFERENCES escritorios(id) ON DELETE SET NULL,
        envia_email BOOLEAN NOT NULL DEFAULT false,
        envia_whatsapp BOOLEAN NOT NULL DEFAULT false,
        entrada_data DATE NULL,
        entrada_valor NUMERIC(15,2) NULL,
        parcelamentos JSONB NOT NULL DEFAULT '[]',   -- até 3: { qtd, valor, primeiroVencimento }
        receita_id INT NULL REFERENCES fin_receitas(id) ON DELETE SET NULL,
        boletos_ids JSONB NOT NULL DEFAULT '[]',
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_acordos_processo ON jur_acordos (processo_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_acordos_registro ON jur_acordos (data_registro) WHERE deleted_at IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_acordos_andamentos (
        id SERIAL PRIMARY KEY,
        acordo_id INT NOT NULL REFERENCES jur_acordos(id) ON DELETE CASCADE,
        data DATE NOT NULL,
        texto TEXT NOT NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_acordos_andamentos_acordo ON jur_acordos_andamentos (acordo_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_acordos_andamentos`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_acordos`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_lancamentos`);
  }
}
