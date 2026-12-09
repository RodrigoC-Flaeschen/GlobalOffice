import { modulosMarcados } from './menu-marcacoes';

describe('modulosMarcados', () => {
  const config = {
    cadastros: [
      { key: 'advogados', sistemas: ['juridico', 'financeiro'] },
      { key: 'produtos', sistemas: ['administrativo'] },
      { key: 'taxas' },
    ],
    tabelas: [{ key: 'centros-custos', sistemas: ['financeiro'] }],
    juridico: [{ key: 'andamentos', sistemas: ['administrativo'] }],
  };

  it('junta os módulos marcados dos itens pedidos', () => {
    expect(modulosMarcados(config, ['advogados', 'produtos']).sort()).toEqual([
      'administrativo',
      'financeiro',
      'juridico',
    ]);
  });

  it('item sem marcação não devolve módulo', () => {
    expect(modulosMarcados(config, ['taxas'])).toEqual([]);
  });

  it('olha só as seções genéricas (Cadastros, Tabelas, Configurações)', () => {
    expect(modulosMarcados(config, ['centros-custos'])).toEqual(['financeiro']);
    expect(modulosMarcados(config, ['andamentos'])).toEqual([]);
  });

  it('sem configuração salva, nada é marcado', () => {
    expect(modulosMarcados(null, ['advogados'])).toEqual([]);
  });
});
