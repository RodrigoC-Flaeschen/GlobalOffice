import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Adds a `chave` column (sequential numeric key) to tables that use UUID as primary key.
 * The `chave` is a simple auto-increment integer displayed in the UI grids.
 * It does NOT replace the UUID primary key — the UUID remains for internal use.
 */
export class AddChaveColumn1737000000020 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── users table ──
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "chave" BIGINT`);
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS users_chave_seq`);
    // Populate existing rows in creation order
    await queryRunner.query(`
      UPDATE "users" SET "chave" = sub.rn
      FROM (
        SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC) AS rn
        FROM "users"
      ) sub
      WHERE "users".id = sub.id AND "users"."chave" IS NULL
    `);
    await queryRunner.query(`
      SELECT setval(
        'users_chave_seq',
        COALESCE((SELECT MAX("chave") FROM "users"), 1),
        (SELECT MAX("chave") FROM "users") IS NOT NULL
      )
    `);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "chave" SET DEFAULT nextval('users_chave_seq')`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "chave" SET NOT NULL`);

    // ── tenants table ──
    await queryRunner.query(`ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "chave" BIGINT`);
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS tenants_chave_seq`);
    await queryRunner.query(`
      UPDATE "tenants" SET "chave" = sub.rn
      FROM (
        SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC) AS rn
        FROM "tenants"
      ) sub
      WHERE "tenants".id = sub.id AND "tenants"."chave" IS NULL
    `);
    await queryRunner.query(`
      SELECT setval(
        'tenants_chave_seq',
        COALESCE((SELECT MAX("chave") FROM "tenants"), 1),
        (SELECT MAX("chave") FROM "tenants") IS NOT NULL
      )
    `);
    await queryRunner.query(`ALTER TABLE "tenants" ALTER COLUMN "chave" SET DEFAULT nextval('tenants_chave_seq')`);
    await queryRunner.query(`ALTER TABLE "tenants" ALTER COLUMN "chave" SET NOT NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "chave"`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS users_chave_seq`);
    await queryRunner.query(`ALTER TABLE "tenants" DROP COLUMN IF EXISTS "chave"`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS tenants_chave_seq`);
  }
}
