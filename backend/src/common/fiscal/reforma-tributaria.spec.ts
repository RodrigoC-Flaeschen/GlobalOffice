import {
  empresaDoSimples,
  errosReformaConfigNfse,
  errosReformaPessoa,
} from './reforma-tributaria';

describe('Reforma tributária — cadastro de pessoas', () => {
  it('cliente comum (sem ente governamental) passa', () => {
    expect(errosReformaPessoa({ destinatarioServico: 0 })).toEqual([]);
  });

  it('operação com ente governamental exige o ente, e vice-versa', () => {
    expect(errosReformaPessoa({ operacaoEnteGov: 1 })).toContain(
      'Informe o ente governamental da operação.',
    );
    expect(errosReformaPessoa({ enteGov: 4 })).toContain(
      'Informe o tipo de operação com o ente governamental.',
    );
    expect(errosReformaPessoa({ operacaoEnteGov: 1, enteGov: 4 })).toEqual([]);
  });

  it('ente "Outro" exige a descrição', () => {
    expect(errosReformaPessoa({ operacaoEnteGov: 5, enteGov: 9 })).toContain(
      'Descreva o ente governamental.',
    );
    expect(
      errosReformaPessoa({
        operacaoEnteGov: 5,
        enteGov: 9,
        enteGovDescricao: 'Comitê Gestor do IBS',
      }),
    ).toEqual([]);
  });

  it('recusa códigos fora do leiaute nacional', () => {
    const erros = errosReformaPessoa({
      operacaoEnteGov: 6,
      enteGov: 5,
      destinatarioServico: 7,
    });
    expect(erros).toEqual(
      expect.arrayContaining([
        'Operação com ente governamental inválida.',
        'Ente governamental inválido.',
        'Destinatário do serviço inválido.',
      ]),
    );
  });
});

describe('Reforma tributária — configuração da NFS-e', () => {
  it('empresa fora do Simples: só a finalidade', () => {
    expect(errosReformaConfigNfse({ finalidade: 0 }, false)).toEqual([]);
    expect(
      errosReformaConfigNfse({ finalidade: 0, regimeApuracaoSn: 1 }, false),
    ).toHaveLength(1);
  });

  it('empresa do Simples precisa do regime de apuração', () => {
    expect(errosReformaConfigNfse({ finalidade: 0 }, true)).toEqual([
      'Empresa do Simples Nacional: informe o regime de apuração.',
    ]);
    expect(
      errosReformaConfigNfse(
        { finalidade: 0, regimeApuracaoSn: 2, percentualTributosSn: 6 },
        true,
      ),
    ).toEqual([]);
  });

  it('finalidade, regime e percentual fora da faixa são recusados', () => {
    const erros = errosReformaConfigNfse(
      { finalidade: 3, regimeApuracaoSn: 4, percentualTributosSn: 120 },
      true,
    );
    expect(erros).toHaveLength(3);
  });

  it('reconhece a empresa do Simples pelo regime de tributação', () => {
    expect(empresaDoSimples('simples')).toBe(true);
    expect(empresaDoSimples('simples_excesso')).toBe(true);
    expect(empresaDoSimples('lucro_presumido')).toBe(false);
    expect(empresaDoSimples(null)).toBe(false);
  });
});
