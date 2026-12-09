import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Colunas que as entidades já usam mas nenhuma migration criava (o banco de
 * desenvolvimento provavelmente recebeu essas colunas por synchronize). Sem elas,
 * qualquer consulta à tabela users falha ("column pessoa_id does not exist") e o login
 * não funciona em um banco criado só pelas migrations ou restaurado do backup.
 * Tudo com IF NOT EXISTS: em bancos que já têm as colunas, nada muda.
 */
export class AddMissingEntityColumns1737000000076 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS pessoa_id integer;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS sessao_min integer;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS acesso_tarefas varchar(100);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS editar_atendimento boolean NOT NULL DEFAULT false;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS editar_atendimento_financeiro boolean NOT NULL DEFAULT false;

      ALTER TABLE atendimentos ADD COLUMN IF NOT EXISTS pessoa_id integer;
      ALTER TABLE atendimentos ADD COLUMN IF NOT EXISTS modulo varchar(50) NOT NULL DEFAULT 'geral';
      ALTER TABLE atendimentos ADD COLUMN IF NOT EXISTS user_id uuid;

      ALTER TABLE whatsapp_configs ADD COLUMN IF NOT EXISTS url varchar(500) NOT NULL DEFAULT '';

      CREATE TABLE IF NOT EXISTS sistema_configs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        chave varchar(100) NOT NULL UNIQUE,
        valor jsonb NOT NULL DEFAULT '{}',
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      );
    `);
  }

  public async down(): Promise<void> {
    // Intencionalmente vazio: essas colunas podem já existir antes desta migration
    // (criadas fora das migrations) e removê-las apagaria dados.
  }
}
