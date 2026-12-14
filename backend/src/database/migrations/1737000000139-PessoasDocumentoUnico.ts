import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * CPF/CNPJ único por cliente no cadastro de pessoas.
 *
 * Cria o índice único uq_pessoas_tenant_documento: dentro do mesmo tenant não pode haver
 * duas pessoas (não excluídas) com os mesmos números de CPF/CNPJ, com ou sem máscara.
 * A API já confere isso antes de gravar; o índice segura o caso de duas gravações ao
 * mesmo tempo (ex.: clique duplo em Salvar).
 *
 * Registros repetidos que já existiam NÃO são apagados nem alterados: em cada grupo de
 * repetidos, o cadastro principal (o ativo mais antigo) fica como está e os demais são
 * marcados com documento_duplicado = true, ficando fora do índice até alguém corrigir
 * o documento ou desativar/excluir o repetido. Assim a migration nunca falha por causa
 * de dados antigos. Para listar os marcados:
 *   SELECT id, nome, cpf_cnpj, ativo FROM pessoas WHERE documento_duplicado ORDER BY cpf_cnpj;
 */
export class PessoasDocumentoUnico1737000000139 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE pessoas ADD COLUMN IF NOT EXISTS documento_duplicado boolean NOT NULL DEFAULT false;

      WITH ordenados AS (
        SELECT id,
               row_number() OVER (
                 PARTITION BY tenant_id, regexp_replace(cpf_cnpj, '[^0-9]', '', 'g')
                 ORDER BY ativo DESC, id ASC
               ) AS posicao
          FROM pessoas
         WHERE deleted_at IS NULL
           AND regexp_replace(coalesce(cpf_cnpj, ''), '[^0-9]', '', 'g') <> ''
      )
      UPDATE pessoas p
         SET documento_duplicado = true
        FROM ordenados o
       WHERE p.id = o.id AND o.posicao > 1;

      CREATE UNIQUE INDEX IF NOT EXISTS uq_pessoas_tenant_documento
        ON pessoas (tenant_id, (regexp_replace(cpf_cnpj, '[^0-9]', '', 'g')))
        WHERE deleted_at IS NULL
          AND NOT documento_duplicado
          AND regexp_replace(coalesce(cpf_cnpj, ''), '[^0-9]', '', 'g') <> '';
    `);

    const [{ n }] = await queryRunner.query(
      `SELECT count(*)::int AS n FROM pessoas WHERE documento_duplicado`,
    );
    if (n > 0) {
      console.warn(
        `[pessoas] ${n} cadastro(s) com CPF/CNPJ repetido foram marcados com documento_duplicado = true ` +
          `(nada foi apagado). Veja: SELECT id, nome, cpf_cnpj FROM pessoas WHERE documento_duplicado;`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS uq_pessoas_tenant_documento;
      ALTER TABLE pessoas DROP COLUMN IF EXISTS documento_duplicado;
    `);
  }
}
