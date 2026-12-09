import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinanceiroTables1737000000074 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_receitas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data DATE NOT NULL,
        numero_documento VARCHAR(50) NULL,
        cliente_id INT NULL,
        escritorio_id INT NULL,
        total_liquido DECIMAL(15,2) NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'aberto',
        centro_custo_id INT NULL,
        forma_pagamento_id INT NULL,
        observacoes TEXT NULL,
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_receitas_parcelas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        receita_id INT NOT NULL,
        numero_parcela INT NOT NULL DEFAULT 1,
        valor DECIMAL(15,2) NOT NULL DEFAULT 0,
        vencimento DATE NOT NULL,
        data_recebimento DATE NULL,
        valor_recebido DECIMAL(15,2) NULL,
        conta_id INT NULL,
        forma_pagamento_id INT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'aberto',
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_despesas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data_compra DATE NOT NULL,
        numero_documento VARCHAR(50) NULL,
        fornecedor_id INT NULL,
        escritorio_id INT NULL,
        centro_custo_id INT NULL,
        total_compra DECIMAL(15,2) NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'aberto',
        observacoes TEXT NULL,
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_despesas_parcelas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        despesa_id INT NOT NULL,
        numero_parcela INT NOT NULL DEFAULT 1,
        valor DECIMAL(15,2) NOT NULL DEFAULT 0,
        vencimento DATE NOT NULL,
        data_pagamento DATE NULL,
        valor_pago DECIMAL(15,2) NULL,
        conta_id INT NULL,
        forma_pagamento_id INT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'aberto',
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_rascunhos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data DATE NOT NULL,
        cliente_id INT NULL,
        escritorio_id INT NULL,
        forma_pagamento_id INT NULL,
        centro_custo_id INT NULL,
        valor_total DECIMAL(15,2) NOT NULL DEFAULT 0,
        situacao VARCHAR(20) NOT NULL DEFAULT 'aberto',
        observacoes TEXT NULL,
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_contratos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        numero VARCHAR(50) NULL,
        cliente_id INT NULL,
        data_inicio DATE NULL,
        data_fim DATE NULL,
        valor DECIMAL(15,2) NOT NULL DEFAULT 0,
        indice_correcao VARCHAR(100) NULL,
        escritorio_id INT NULL,
        observacoes TEXT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'ativo',
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_contratos`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_rascunhos`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_despesas_parcelas`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_despesas`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_receitas_parcelas`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_receitas`);
  }
}
