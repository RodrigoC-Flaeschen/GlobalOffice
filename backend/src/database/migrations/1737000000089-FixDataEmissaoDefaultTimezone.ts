import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * O default anterior (CURRENT_DATE) usa o fuso horário do servidor do banco
 * (UTC), fazendo a data de emissão "virar o dia" horas antes do horário de
 * Brasília. Ajusta o default para calcular a data já no fuso de São Paulo.
 */
export class FixDataEmissaoDefaultTimezone1737000000089
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_boletos
      ALTER COLUMN data_emissao SET DEFAULT ((NOW() AT TIME ZONE 'America/Sao_Paulo')::date)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_boletos
      ALTER COLUMN data_emissao SET DEFAULT CURRENT_DATE
    `);
  }
}
