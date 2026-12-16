import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 7 (parte 2): contratos de honorários.
 *
 *   jur_contratos_honorarios   o contrato com o cliente: dados, situação (ativo, encerrado,
 *                              suspenso, cancelado), documento anexado e as opções de
 *                              cobrança, que podem ser combinadas: percentual no sucesso
 *                              (sobre o valor da liquidação do processo), cobrança fixa
 *                              (entrada + parcelas) e cobrança recorrente (mensal)
 *   jur_honorarios_parcelas    liga cada parcela do contrato à parcela da receita no
 *                              Financeiro (fin_receitas_parcelas), com o tipo da parcela,
 *                              a referência que evita gerar a mesma parcela duas vezes e
 *                              o boleto, quando houver. Valor, vencimento e recebimento
 *                              ficam só no Financeiro
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoContratosHonorarios1737000000152 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_contratos_honorarios (
        id SERIAL PRIMARY KEY,
        numero VARCHAR(30) NOT NULL,
        data_contrato DATE NOT NULL,
        status VARCHAR(12) NOT NULL DEFAULT 'ativo'
          CHECK (status IN ('ativo', 'encerrado', 'suspenso', 'cancelado')),
        escritorio_id INT NULL REFERENCES escritorios(id) ON DELETE SET NULL,
        processo_id INT NULL REFERENCES jur_processos(id) ON DELETE SET NULL,
        cliente_id INT NOT NULL REFERENCES pessoas(id),
        tipo_contrato_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        servico_id INT NULL REFERENCES servicos(id) ON DELETE SET NULL,
        objeto TEXT NULL,
        observacoes TEXT NULL,
        -- percentual no sucesso (calculado sobre o valor da liquidação do processo)
        exito_percentual NUMERIC(7,4) NULL,
        exito_previsao DATE NULL,
        -- cobrança fixa
        entrada_valor NUMERIC(15,2) NULL,
        entrada_vencimento DATE NULL,
        fixo_qtd INT NULL,
        fixo_valor NUMERIC(15,2) NULL,
        fixo_primeiro_vencimento DATE NULL,
        -- cobrança recorrente
        recorrente_dia SMALLINT NULL CHECK (recorrente_dia BETWEEN 1 AND 31),
        recorrente_valor NUMERIC(15,2) NULL,
        recorrente_de DATE NULL,
        recorrente_ate DATE NULL,
        -- boletos
        modelo_boleto_id INT NULL REFERENCES fin_config_boletos(id) ON DELETE SET NULL,
        envia_email BOOLEAN NOT NULL DEFAULT false,
        -- documento do contrato
        documento_nome VARCHAR(255) NULL,
        documento_path VARCHAR(255) NULL,
        documento_mime VARCHAR(100) NULL,
        documento_size INT NULL,
        receita_id INT NULL REFERENCES fin_receitas(id) ON DELETE SET NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_contratos_honorarios_numero ON jur_contratos_honorarios (numero) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_contratos_honorarios_processo ON jur_contratos_honorarios (processo_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_contratos_honorarios_cliente ON jur_contratos_honorarios (cliente_id) WHERE deleted_at IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_honorarios_parcelas (
        id SERIAL PRIMARY KEY,
        contrato_id INT NOT NULL REFERENCES jur_contratos_honorarios(id) ON DELETE CASCADE,
        referencia VARCHAR(30) NOT NULL,   -- entrada, fixa-3, recorrente-2027-03, exito
        tipo VARCHAR(12) NOT NULL CHECK (tipo IN ('entrada', 'fixa', 'recorrente', 'exito')),
        receita_parcela_id INT NULL REFERENCES fin_receitas_parcelas(id) ON DELETE SET NULL,
        boleto_id INT NULL REFERENCES fin_boletos(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (contrato_id, referencia)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_honorarios_parcelas_parcela ON jur_honorarios_parcelas (receita_parcela_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_honorarios_parcelas`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_contratos_honorarios`);
  }
}
