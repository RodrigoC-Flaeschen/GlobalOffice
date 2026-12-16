import {
  AGRUPAMENTOS,
  NOMES_AGRUPAMENTO,
  sqlDoAgrupamento,
} from './agrupamentos';

describe('agrupamentos dos gráficos judiciais', () => {
  it('todo agrupamento tem nome e SQL', () => {
    for (const a of AGRUPAMENTOS) {
      expect(NOMES_AGRUPAMENTO[a]).toBeTruthy();
      const s = sqlDoAgrupamento(a);
      expect(s.chave).toBeTruthy();
      expect(s.rotulo).toBeTruthy();
    }
  });

  it('listas de Tabelas usam o item do processo', () => {
    expect(sqlDoAgrupamento('acao').join).toContain('p.acao_id');
    expect(sqlDoAgrupamento('materia').join).toContain('p.materia_id');
    expect(sqlDoAgrupamento('situacao').join).toContain('p.situacao_id');
  });

  it('anos ficam em ordem cronológica; os demais, do maior para o menor', () => {
    expect(sqlDoAgrupamento('ano').ordem).toMatch(/^chave/);
    for (const a of AGRUPAMENTOS.filter((x) => x !== 'ano'))
      expect(sqlDoAgrupamento(a).ordem).toMatch(/^quantidade DESC/);
  });

  it('advogado passa pelos advogados do processo', () => {
    expect(sqlDoAgrupamento('advogado').join).toContain(
      'jur_processo_advogados',
    );
  });
});
