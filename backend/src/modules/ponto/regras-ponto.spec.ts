import {
  Grade,
  datasDoPeriodo,
  decidirBatida,
  distanciaMetros,
  ehFeriado,
  errosGrade,
  foraDaGrade,
  foraDoLocal,
  formatarMinutos,
  montarDia,
  noHorarioDeBrasilia,
  previstoNoDia,
} from './regras-ponto';

const grade: Grade = {
  turnos: [
    { entrada: '08:00', saida: '12:00' },
    { entrada: '13:00', saida: '17:00' },
    { entrada: null, saida: null },
  ],
  toleranciaMin: 10,
  extraSabado: true,
  extraDomingo: false,
  extraFeriado: false,
};
const SEGUNDA = 1;
const SABADO = 6;
const DOMINGO = 0;

describe('Controle de ponto — grade', () => {
  it('grade correta não tem erros', () => {
    expect(errosGrade(grade)).toEqual([]);
  });

  it('recusa turno sem saída, saída antes da entrada e turno que invade o anterior', () => {
    const erros = errosGrade({
      ...grade,
      turnos: [
        { entrada: '08:00', saida: '12:00' },
        { entrada: '11:00', saida: '10:00' },
        { entrada: '18:00', saida: null },
      ],
    });
    expect(erros).toEqual([
      'Turno 2: a saída precisa ser depois da entrada.',
      'Turno 2: começa antes do fim do turno anterior.',
      'Turno 3: informe a entrada e a saída.',
    ]);
  });

  it('recusa tolerância fora da faixa', () => {
    expect(errosGrade({ ...grade, toleranciaMin: 200 })).toEqual([
      'A tolerância deve ficar entre 0 e 120 minutos.',
    ]);
  });
});

describe('Controle de ponto — batida fora da grade', () => {
  it('dentro do turno ou da tolerância está dentro', () => {
    expect(foraDaGrade(grade, '07:50', SEGUNDA, false)).toBe(false);
    expect(foraDaGrade(grade, '12:10', SEGUNDA, false)).toBe(false);
    expect(foraDaGrade(grade, '15:00', SEGUNDA, false)).toBe(false);
  });

  it('fora de todos os turnos está fora', () => {
    expect(foraDaGrade(grade, '07:49', SEGUNDA, false)).toBe(true);
    expect(foraDaGrade(grade, '12:30', SEGUNDA, false)).toBe(true);
    expect(foraDaGrade(grade, '19:00', SEGUNDA, false)).toBe(true);
  });

  it('sábado, domingo e feriado seguem a permissão de trabalho extra', () => {
    expect(foraDaGrade(grade, '10:00', SABADO, false)).toBe(false);
    expect(foraDaGrade(grade, '10:00', DOMINGO, false)).toBe(true);
    expect(foraDaGrade(grade, '10:00', SEGUNDA, true)).toBe(true);
  });

  it('sem grade, nada fica fora', () => {
    expect(foraDaGrade(null, '03:00', DOMINGO, true)).toBe(false);
  });
});

describe('Controle de ponto — local', () => {
  const escritorio = {
    latitude: -30.0346,
    longitude: -51.2177,
    raioMetros: 200,
  };

  it('calcula a distância em metros', () => {
    // ~111 km por grau de latitude
    expect(Math.round(distanciaMetros(0, 0, 1, 0) / 1000)).toBe(111);
  });

  it('perto do escritório está dentro; longe ou sem localização está fora', () => {
    expect(foraDoLocal(escritorio, -30.035, -51.218)).toBe(false);
    expect(foraDoLocal(escritorio, -30.05, -51.2177)).toBe(true);
    expect(foraDoLocal(escritorio, null, null)).toBe(true);
  });

  it('sem local configurado, nada fica fora', () => {
    expect(
      foraDoLocal(
        { latitude: null, longitude: null, raioMetros: 200 },
        null,
        null,
      ),
    ).toBe(false);
  });
});

describe('Controle de ponto — regra fora da grade/local', () => {
  it('permite: grava válida, com o aviso', () => {
    expect(decidirBatida('permite', true, false)).toEqual({
      situacao: 'valida',
      motivos: ['Fora da grade de horários'],
      bloqueada: false,
    });
  });

  it('bloqueia: não grava', () => {
    expect(decidirBatida('bloqueia', false, true).bloqueada).toBe(true);
  });

  it('pede autorização: grava pendente', () => {
    expect(decidirBatida('autorizacao', true, true)).toEqual({
      situacao: 'pendente',
      motivos: ['Fora da grade de horários', 'Fora do local permitido'],
      bloqueada: false,
    });
  });

  it('dentro da grade e do local é sempre válida', () => {
    expect(decidirBatida('bloqueia', false, false)).toEqual({
      situacao: 'valida',
      motivos: [],
      bloqueada: false,
    });
  });
});

describe('Controle de ponto — folha do dia', () => {
  it('previsto: soma dos turnos em dia útil, zero no fim de semana e feriado', () => {
    expect(previstoNoDia(grade, SEGUNDA, false)).toBe(480);
    expect(previstoNoDia(grade, SABADO, false)).toBe(0);
    expect(previstoNoDia(grade, SEGUNDA, true)).toBe(0);
  });

  it('junta as batidas em pares e calcula o saldo', () => {
    // 2026-12-14 é segunda-feira
    const dia = montarDia(
      '2026-12-14',
      ['13:05', '08:00', '17:30', '12:00'],
      grade,
      false,
    );
    expect(dia.pares).toEqual([
      { entrada: '08:00', saida: '12:00' },
      { entrada: '13:05', saida: '17:30' },
    ]);
    expect(dia.trabalhado).toBe(240 + 265);
    expect(dia.saldo).toBe(25);
    expect(dia.incompleto).toBe(false);
  });

  it('batida sem par fica incompleta e não conta', () => {
    const dia = montarDia(
      '2026-12-14',
      ['08:00', '12:00', '13:00'],
      grade,
      false,
    );
    expect(dia.incompleto).toBe(true);
    expect(dia.trabalhado).toBe(240);
    expect(dia.saldo).toBe(-240);
  });

  it('turno abonado conta como trabalhado', () => {
    const dia = montarDia('2026-12-14', ['08:00', '12:00'], grade, false, [
      { turno: 2, tipoAbono: 'Consulta médica' },
    ]);
    expect(dia.abonado).toBe(240);
    expect(dia.saldo).toBe(0);
  });
});

describe('Controle de ponto — datas', () => {
  it('usa o horário de Brasília', () => {
    // 01:30 UTC de 15/12 ainda é 14/12 em Brasília (22:30, segunda-feira)
    expect(noHorarioDeBrasilia(new Date('2026-12-15T01:30:00Z'))).toEqual({
      data: '2026-12-14',
      hora: '22:30',
      diaSemana: 1,
    });
  });

  it('lista as datas do período e reconhece o feriado', () => {
    expect(datasDoPeriodo('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(ehFeriado('2027-01-01', new Set(['01/01']))).toBe(true);
    expect(ehFeriado('2027-01-02', new Set(['01/01']))).toBe(false);
  });

  it('formata minutos como horas', () => {
    expect(formatarMinutos(505)).toBe('8:25');
    expect(formatarMinutos(-65)).toBe('-1:05');
  });
});
