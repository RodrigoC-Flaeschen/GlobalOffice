import {
  calendarioForense,
  emRecesso,
  pascoa,
  somarDiasUteis,
} from './dias-uteis';

/** Calendário como o do Registro de Eventos (móveis gravados com o dia de 2026). */
const EVENTOS = [
  ['01/01', 'Confraternização Universal'],
  ['21/04', 'Tiradentes'],
  ['01/05', 'Dia do Trabalho'],
  ['07/09', 'Independência do Brasil'],
  ['12/10', 'Nossa Senhora Aparecida'],
  ['02/11', 'Finados'],
  ['15/11', 'Proclamação da República'],
  ['20/11', 'Dia da Consciência Negra'],
  ['25/12', 'Natal'],
  ['16/02', 'Carnaval (Segunda-feira)'],
  ['17/02', 'Carnaval (Terça-feira)'],
  ['03/04', 'Sexta-feira Santa'],
  ['05/04', 'Páscoa'],
  ['04/06', 'Corpus Christi'],
].map(([dia, evento]) => ({ dia, evento }));

const util = calendarioForense(EVENTOS);

describe('dias úteis do prazo', () => {
  it('calcula a Páscoa de vários anos', () => {
    expect(pascoa(2024)).toBe('2024-03-31');
    expect(pascoa(2026)).toBe('2026-04-05');
    expect(pascoa(2027)).toBe('2027-03-28');
  });

  it('não conta fim de semana nem feriado fixo', () => {
    // Intimação na quinta 12/11/2026, 15 dias: pula 20/11 (Consciência Negra).
    expect(somarDiasUteis('2026-11-12', 15, util)).toBe('2026-12-04');
    expect(util('2026-11-20')).toBe(false);
    expect(util('2026-11-21')).toBe(false); // sábado
  });

  it('recesso forense de 20/12 a 20/01 suspende a contagem', () => {
    expect(emRecesso('2026-12-19')).toBe(false);
    expect(emRecesso('2026-12-20')).toBe(true);
    expect(emRecesso('2027-01-20')).toBe(true);
    expect(emRecesso('2027-01-21')).toBe(false);
    // Segunda 14/12/2026, 5 dias: 15 a 18 contam, o 5º dia só em 21/01/2027.
    expect(somarDiasUteis('2026-12-14', 5, util)).toBe('2027-01-21');
  });

  it('feriados móveis são calculados para o ano do prazo', () => {
    // 2027: Sexta-feira Santa em 26/03, não em 03/04 como está gravado para 2026.
    expect(util('2027-03-26')).toBe(false);
    expect(somarDiasUteis('2027-03-25', 1, util)).toBe('2027-03-29');
    expect(somarDiasUteis('2027-04-01', 1, util)).toBe('2027-04-02');
    // Carnaval de 2027: 08 e 09/02.
    expect(util('2027-02-08')).toBe(false);
    expect(util('2027-02-09')).toBe(false);
  });

  it('feriado do escritório também conta como dia sem expediente', () => {
    const comMunicipal = calendarioForense([
      ...EVENTOS,
      { dia: '25/01', evento: 'Aniversário da cidade' },
    ]);
    expect(comMunicipal('2027-01-25')).toBe(false);
    expect(somarDiasUteis('2027-01-22', 1, comMunicipal)).toBe('2027-01-26');
  });

  it('zero dias: o próprio dia, ou o próximo útil', () => {
    expect(somarDiasUteis('2026-11-18', 0, util)).toBe('2026-11-18');
    expect(somarDiasUteis('2026-11-21', 0, util)).toBe('2026-11-23');
  });

  it('ignora evento com dia fora do formato DD/MM', () => {
    const cal = calendarioForense([{ dia: '2026-11-18', evento: 'Errado' }]);
    expect(cal('2026-11-18')).toBe(true);
  });
});
