import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameUserTypes1737000000021 implements MigrationInterface {
  // Disabled: ALTER TYPE ... ADD VALUE cannot be used in the same transaction
  // that adds it, so this migration must run each statement auto-committed.
  public transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Step 1: add new values to the existing enum
    await queryRunner.query(`ALTER TYPE user_type ADD VALUE IF NOT EXISTS 'gerente'`);
    await queryRunner.query(`ALTER TYPE user_type ADD VALUE IF NOT EXISTS 'operador'`);

    // Step 2: update existing data (master and admin → gerente, operacional → operador)
    await queryRunner.query(`UPDATE "users" SET "tipo" = 'gerente' WHERE "tipo" IN ('master', 'admin')`);
    await queryRunner.query(`UPDATE "users" SET "tipo" = 'operador' WHERE "tipo" = 'operacional'`);

    // Step 3: convert column to text so we can drop the old enum
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" TYPE text USING "tipo"::text`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" SET DEFAULT 'operador'`);

    // Step 4: drop old enum type and recreate with only the new values
    await queryRunner.query(`DROP TYPE IF EXISTS user_type`);
    await queryRunner.query(`CREATE TYPE user_type AS ENUM ('gerente', 'operador')`);

    // Step 5: convert column back to the new enum
    // (default must be dropped first — Postgres cannot auto-cast a text default to the new enum type)
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" DROP DEFAULT`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" TYPE user_type USING "tipo"::user_type`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" SET DEFAULT 'operador'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE user_type ADD VALUE IF NOT EXISTS 'master'`);
    await queryRunner.query(`ALTER TYPE user_type ADD VALUE IF NOT EXISTS 'admin'`);
    await queryRunner.query(`ALTER TYPE user_type ADD VALUE IF NOT EXISTS 'operacional'`);
    await queryRunner.query(`UPDATE "users" SET "tipo" = 'admin' WHERE "tipo" = 'gerente'`);
    await queryRunner.query(`UPDATE "users" SET "tipo" = 'operacional' WHERE "tipo" = 'operador'`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" TYPE text USING "tipo"::text`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" SET DEFAULT 'operacional'`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_type`);
    await queryRunner.query(`CREATE TYPE user_type AS ENUM ('master', 'admin', 'operacional')`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" DROP DEFAULT`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" TYPE user_type USING "tipo"::user_type`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "tipo" SET DEFAULT 'operacional'`);
  }
}
