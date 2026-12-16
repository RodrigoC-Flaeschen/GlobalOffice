import { diasAntes, gruposDoRequisitorio, sqlDoGrupo } from './regras';

const HOJE = '2026-12-16';

describe('Requisitórios — grupos dos contadores', () => {
  it('em aberto e disponível para levantamento', () => {
    expect(
      gruposDoRequisitorio(
        { situacao: 'disponivel', dataSituacao: '2026-12-01', dataBaixa: null },
        HOJE,
      ),
    ).toEqual(['em-aberto', 'disponivel']);
    expect(
      gruposDoRequisitorio(
        { situacao: 'expedido', dataSituacao: '2026-12-01', dataBaixa: null },
        HOJE,
      ),
    ).toEqual(['em-aberto']);
  });

  it('sem notícias: em aberto sem mudança há mais de 90 dias', () => {
    expect(diasAntes(HOJE, 90)).toBe('2026-09-17');
    expect(
      gruposDoRequisitorio(
        { situacao: 'expedido', dataSituacao: '2026-09-16', dataBaixa: null },
        HOJE,
      ),
    ).toEqual(['em-aberto', 'sem-noticias']);
    expect(
      gruposDoRequisitorio(
        { situacao: 'expedido', dataSituacao: '2026-09-17', dataBaixa: null },
        HOJE,
      ),
    ).toEqual(['em-aberto']);
  });

  it('baixado vale mais que a situação; cancelado e suspenso ficam à parte', () => {
    expect(
      gruposDoRequisitorio(
        {
          situacao: 'disponivel',
          dataSituacao: '2026-01-01',
          dataBaixa: '2026-12-10',
        },
        HOJE,
      ),
    ).toEqual(['baixados']);
    expect(
      gruposDoRequisitorio(
        { situacao: 'suspenso', dataSituacao: '2026-01-01', dataBaixa: null },
        HOJE,
      ),
    ).toEqual(['cancelados']);
  });

  it('SQL dos grupos usa a data de hoje do parâmetro', () => {
    expect(sqlDoGrupo('sem-noticias', '$1')).toContain('$1::date - 90');
    expect(sqlDoGrupo('todos', '$1')).toBe('true');
  });
});
