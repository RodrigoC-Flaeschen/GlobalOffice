import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Bancos de clientes passam a se chamar GlobalOffice_<código do cliente> (ex.:
 * GlobalOffice_009), em vez de go_<uuid>. O nome antigo continua aceito só até o comando
 * bancos-clientes renomear os bancos que já existem.
 *
 * O código (tenants.chave) passa a ser único: as cargas iniciais gravaram códigos fixos sem
 * avançar a sequência, então um cliente novo podia nascer com o código de outro (e os dois
 * disputariam o mesmo banco). Códigos repetidos ganham um número novo (fica com o código
 * o cliente mais antigo) e a sequência passa a continuar do maior código existente.
 */
export class BancoClienteGlobalOffice1737000000140 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      SELECT setval('tenants_chave_seq', GREATEST(
        (SELECT COALESCE(MAX(chave), 0) FROM tenants),
        (SELECT last_value FROM tenants_chave_seq)), true);
      UPDATE tenants t SET chave = nextval('tenants_chave_seq')
        FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY chave ORDER BY created_at, id) AS n
                FROM tenants) d
       WHERE d.id = t.id AND d.n > 1;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_tenants_chave ON tenants (chave);
    `);
    await queryRunner.query(`
      ALTER TABLE tenants DROP CONSTRAINT IF EXISTS ck_tenants_db_name;
      ALTER TABLE tenants ADD CONSTRAINT ck_tenants_db_name
        CHECK (db_name IS NULL
               OR db_name ~ '^GlobalOffice_[0-9]{3,}$'
               OR db_name ~ '^go_[0-9a-f]{32}$');
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Só volta se nenhum banco estiver com o nome novo (renomeie de volta antes).
    await queryRunner.query(`
      DROP INDEX IF EXISTS uq_tenants_chave;
      ALTER TABLE tenants DROP CONSTRAINT IF EXISTS ck_tenants_db_name;
      ALTER TABLE tenants ADD CONSTRAINT ck_tenants_db_name
        CHECK (db_name IS NULL OR db_name ~ '^go_[0-9a-f]{32}$');
    `);
  }
}
