/*
 * Migration: cria a tabela pessoa_contatos
 * Relacionamento 1:N com a tabela pessoas
 */

import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePessoaContatosTable1737000000014 implements MigrationInterface {
  async up(qr: QueryRunner) {
    await qr.query(`
      CREATE TABLE pessoa_contatos (
        id SERIAL PRIMARY KEY,
        pessoa_id INTEGER NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
        tenant_id UUID,
        nome VARCHAR(255) NOT NULL,
        tipo_contato VARCHAR(100),
        financeiro BOOLEAN DEFAULT FALSE,
        financeiro_nfe BOOLEAN DEFAULT FALSE,
        cep VARCHAR(10),
        endereco VARCHAR(255),
        complemento VARCHAR(100),
        bairro VARCHAR(100),
        cidade VARCHAR(100),
        uf VARCHAR(2),
        email VARCHAR(255),
        telefone VARCHAR(20),
        celular VARCHAR(20),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX idx_pessoa_contatos_pessoa ON pessoa_contatos(pessoa_id);
    `);
  }

  async down(qr: QueryRunner) {
    await qr.query(`DROP TABLE IF EXISTS pessoa_contatos;`);
  }
}
