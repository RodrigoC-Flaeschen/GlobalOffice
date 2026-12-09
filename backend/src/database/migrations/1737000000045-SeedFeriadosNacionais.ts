import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedFeriadosNacionais1737000000045 implements MigrationInterface {
  private readonly feriados: [string, string][] = [
    ['01/01', 'Confraternização Universal'],
    ['21/04', 'Tiradentes'],
    ['01/05', 'Dia do Trabalho'],
    ['07/09', 'Independência do Brasil'],
    ['12/10', 'Nossa Senhora Aparecida'],
    ['02/11', 'Finados'],
    ['15/11', 'Proclamação da República'],
    ['20/11', 'Dia da Consciência Negra'],
    ['25/12', 'Natal'],
    // Feriados móveis para o ano em que a migration é executada (2026: Páscoa = 05/04)
    ['16/02', 'Carnaval (Segunda-feira)'],
    ['17/02', 'Carnaval (Terça-feira)'],
    ['03/04', 'Sexta-feira Santa'],
    ['05/04', 'Páscoa'],
    ['04/06', 'Corpus Christi'],
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [dia, evento] of this.feriados) {
      // Usa concatenação literal para evitar ambiguidade de tipos em parâmetros reutilizados
      const diaSafe = dia.replace(/'/g, "''");
      const eventoSafe = evento.replace(/'/g, "''");
      await queryRunner.query(
        `INSERT INTO eventos (tenant_id, dia, evento)
         SELECT NULL, '${diaSafe}', '${eventoSafe}'
         WHERE NOT EXISTS (
           SELECT 1 FROM eventos WHERE tenant_id IS NULL AND evento = '${eventoSafe}'
         )`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const nomes = this.feriados.map(([, e]) => `'${e.replace(/'/g, "''")}'`).join(', ');
    await queryRunner.query(
      `DELETE FROM eventos WHERE tenant_id IS NULL AND evento IN (${nomes})`,
    );
  }
}
