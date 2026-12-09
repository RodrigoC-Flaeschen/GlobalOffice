/*
 * Migration: CreateCadastrosTabelas
 * Cria todas as tabelas do módulo Cadastros:
 *   advogados, advogados_contrarios, impostos, produtos,
 *   servicos, taxas, contas_financeiras, formas_pagamento, plano_contas
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCadastrosTabelas1737000000058 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS advogados (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        nome VARCHAR(300) NOT NULL,
        oab VARCHAR(50) NULL,
        email VARCHAR(200) NULL,
        telefone VARCHAR(30) NULL,
        cidade VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS advogados_contrarios (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        nome VARCHAR(300) NOT NULL,
        oab VARCHAR(50) NULL,
        cidade VARCHAR(200) NULL,
        telefone VARCHAR(30) NULL,
        email VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS impostos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        descricao VARCHAR(300) NOT NULL,
        sigla VARCHAR(20) NULL,
        conta_financeira VARCHAR(200) NULL,
        conta_contabil VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS produtos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        codigo VARCHAR(50) NULL,
        descricao VARCHAR(300) NOT NULL,
        unidade VARCHAR(50) NULL,
        valor_unitario NUMERIC(15,4) NULL DEFAULT 0,
        estoque_atual INT NULL DEFAULT 0,
        estoque_minimo INT NULL DEFAULT 0,
        observacoes TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS servicos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        codigo VARCHAR(50) NULL,
        descricao VARCHAR(300) NOT NULL,
        valor NUMERIC(15,4) NULL DEFAULT 0,
        conta_contabil VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS taxas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        descricao VARCHAR(300) NOT NULL,
        sigla VARCHAR(20) NULL,
        valor NUMERIC(15,4) NULL DEFAULT 0,
        conta_financeira VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS contas_financeiras (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        descricao VARCHAR(300) NOT NULL,
        banco VARCHAR(200) NULL,
        agencia VARCHAR(20) NULL,
        numero_conta VARCHAR(50) NULL,
        saldo_inicial NUMERIC(15,2) NULL DEFAULT 0,
        data_saldo_inicial DATE NULL,
        tipo VARCHAR(30) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS formas_pagamento (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        opcao VARCHAR(20) NULL DEFAULT 'avista',
        permite_desconto BOOLEAN NOT NULL DEFAULT FALSE,
        descricao VARCHAR(300) NOT NULL,
        abreviatura VARCHAR(50) NULL,
        num_parcelas INT NULL DEFAULT 0,
        pagamento_todo_dia INT NULL DEFAULT 0,
        intervalo_parcelas INT NULL DEFAULT 0,
        prazo_primeira_parcela INT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS plano_contas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        opcao VARCHAR(20) NULL,
        tipo VARCHAR(50) NULL,
        indice VARCHAR(50) NULL,
        nome VARCHAR(300) NOT NULL,
        nivel INT NULL,
        conta_mae_id INT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS plano_contas`);
    await queryRunner.query(`DROP TABLE IF EXISTS formas_pagamento`);
    await queryRunner.query(`DROP TABLE IF EXISTS contas_financeiras`);
    await queryRunner.query(`DROP TABLE IF EXISTS taxas`);
    await queryRunner.query(`DROP TABLE IF EXISTS servicos`);
    await queryRunner.query(`DROP TABLE IF EXISTS produtos`);
    await queryRunner.query(`DROP TABLE IF EXISTS impostos`);
    await queryRunner.query(`DROP TABLE IF EXISTS advogados_contrarios`);
    await queryRunner.query(`DROP TABLE IF EXISTS advogados`);
  }
}
