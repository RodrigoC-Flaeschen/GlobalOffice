import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Tabelas de Propostas — tela Financeiro > Controle de Propostas.
 * fin_propostas: cabeçalho da proposta (cliente, numeração, situação).
 * fin_proposta_itens: itens da proposta, discriminados por tipo ('proposta' | 'implantacao').
 */
export class CreateFinPropostasTables1737000000097
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_propostas (
        id                 SERIAL PRIMARY KEY,
        tenant_id          UUID NULL,
        numero             VARCHAR(30) NULL,
        data               DATE NOT NULL,
        cliente_id         INT NULL,
        encaminhamento     VARCHAR(50) NULL,
        status             VARCHAR(20) NOT NULL DEFAULT 'rascunho',
        motivo_rejeicao    TEXT NULL,
        observacoes        TEXT NULL,
        valor_total        NUMERIC(15,2) NOT NULL DEFAULT 0,
        deleted_at         TIMESTAMPTZ NULL,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_proposta_itens (
        id                 SERIAL PRIMARY KEY,
        tenant_id          UUID NULL,
        proposta_id        INT NOT NULL REFERENCES fin_propostas(id) ON DELETE CASCADE,
        tipo               VARCHAR(20) NOT NULL,
        item               VARCHAR(255) NOT NULL,
        qtd                NUMERIC(10,2) NOT NULL DEFAULT 1,
        valor              NUMERIC(15,2) NOT NULL DEFAULT 0,
        desconto           NUMERIC(15,2) NOT NULL DEFAULT 0,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_propostas_tenant ON fin_propostas(tenant_id) WHERE deleted_at IS NULL;`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_proposta_itens_proposta ON fin_proposta_itens(proposta_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_proposta_itens`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_propostas`);
  }
}
