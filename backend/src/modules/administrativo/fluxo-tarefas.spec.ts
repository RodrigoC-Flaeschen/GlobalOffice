import { diasDoFluxo, somarDias, tarefasDoFluxo } from './fluxo-tarefas';

describe('tarefas geradas por um fluxo', () => {
  it('soma dias corridos, virando o mês e o ano', () => {
    expect(somarDias('2026-12-16', 0)).toBe('2026-12-16');
    expect(somarDias('2026-12-30', 5)).toBe('2027-01-04');
  });

  it('lê os dias do item do fluxo', () => {
    expect(diasDoFluxo('5')).toBe(5);
    expect(diasDoFluxo(3)).toBe(3);
    expect(diasDoFluxo('')).toBeNull();
    expect(diasDoFluxo('abc')).toBeNull();
    expect(diasDoFluxo(-1)).toBeNull();
  });

  it('uma tarefa por item, com prazos contados a partir de hoje', () => {
    const r = tarefasDoFluxo(
      {
        classificacao: 'Judicial',
        materia: 'Cível',
        gestor: 'Ana',
        tarefasVinculadas: [
          {
            tarefa: 'Contestar',
            executor: 'Bruno',
            setor: 'Contencioso',
            prazoDesejavel: '3',
            prazoFinal: '10',
          },
          { tarefa: 'Conferir', prazoFinal: '' },
        ],
      },
      {
        hoje: '2026-12-16',
        clienteNome: 'Maria',
        numeroRegistro: 'P-1',
        atividade: 'Gerada pela publicação',
      },
    );
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({
      tipoTarefa: 'Contestar',
      executor: 'Bruno',
      setorResponsavel: 'Contencioso',
      prazoDesejavel: '2026-12-19',
      prazo: '2026-12-26',
      clienteNome: 'Maria',
      numeroRegistro: 'P-1',
      materia: 'Cível',
      atividade: 'Gerada pela publicação',
    });
    expect(r[1]).toMatchObject({
      tipoTarefa: 'Conferir',
      prazo: null,
      prazoDesejavel: null,
      executor: null,
    });
  });

  it('fluxo sem tarefas não gera nada', () => {
    expect(
      tarefasDoFluxo(
        {
          classificacao: null,
          materia: null,
          gestor: null,
          tarefasVinculadas: null,
        },
        {
          hoje: '2026-12-16',
          clienteNome: null,
          numeroRegistro: null,
          atividade: '',
        },
      ),
    ).toEqual([]);
  });
});
