import {
  faixaDeAtraso,
  linhaDoTempo,
  porFaixa,
  serieMensal,
  ultimos12Meses,
} from './painel-regras';

describe('Painel do gestor — regras', () => {
  it('linha do tempo: com hora primeiro, em ordem; dia todo no fim', () => {
    const r = linhaDoTempo([
      { hora: null, tipo: 'tarefa', titulo: 'Tarefa', quem: null },
      { hora: '14:00:00', tipo: 'agenda', titulo: 'Reunião', quem: 'Ana' },
      { hora: null, tipo: 'prazo', titulo: 'Prazo', quem: 'Bia' },
      { hora: '09:30:00', tipo: 'audiencia', titulo: 'Audiência', quem: null },
    ]);
    expect(r.map((i) => i.titulo)).toEqual([
      'Audiência',
      'Reunião',
      'Prazo',
      'Tarefa',
    ]);
    expect(r[0].hora).toBe('09:30');
  });

  it('faixas de atraso do contas a receber', () => {
    expect(faixaDeAtraso(1)).toBe('1 a 30 dias');
    expect(faixaDeAtraso(31)).toBe('31 a 60 dias');
    expect(faixaDeAtraso(90)).toBe('61 a 90 dias');
    expect(faixaDeAtraso(91)).toBe('Mais de 90 dias');
    const f = porFaixa([
      { dias: 5, valor: 100.1 },
      { dias: 20, valor: 0.2 },
      { dias: 200, valor: 50 },
      { dias: 0, valor: 999 }, // vence hoje: não está atrasada
    ]);
    expect(f).toEqual([
      { faixa: '1 a 30 dias', quantidade: 2, valor: 100.3 },
      { faixa: '31 a 60 dias', quantidade: 0, valor: 0 },
      { faixa: '61 a 90 dias', quantidade: 0, valor: 0 },
      { faixa: 'Mais de 90 dias', quantidade: 1, valor: 50 },
    ]);
  });

  it('últimos 12 meses atravessam a virada do ano e completam com zero', () => {
    const meses = ultimos12Meses('2026-03-15');
    expect(meses[0]).toBe('2025-04');
    expect(meses[11]).toBe('2026-03');
    expect(meses).toHaveLength(12);
    expect(
      serieMensal(['2026-01', '2026-02'], [{ mes: '2026-02', valor: 10 }]),
    ).toEqual([
      { mes: '2026-01', valor: 0 },
      { mes: '2026-02', valor: 10 },
    ]);
  });
});
