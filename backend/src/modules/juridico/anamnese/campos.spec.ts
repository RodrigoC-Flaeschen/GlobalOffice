import {
  ACOES_RAPIDAS,
  CAMPOS_ANAMNESE,
  ABAS_ANAMNESE,
  conferirDados,
  pedidoParaIa,
  textoDoCaso,
} from './campos';

const basicos = {
  posicao: 'Polo ativo',
  area: 'Civil',
  tipoAcao: 'Ação de cobrança',
};

describe('Anamnese: campos', () => {
  it('cada campo tem chave única e as 6 abas existem', () => {
    const total = ABAS_ANAMNESE.reduce((s, a) => s + a.campos.length, 0);
    expect(CAMPOS_ANAMNESE.size).toBe(total);
    expect(ABAS_ANAMNESE.map((a) => a.rotulo)).toEqual([
      'Dados gerais',
      'Partes',
      'Fatos',
      'Estratégia',
      'Provas',
      'Consulta IA',
    ]);
  });

  it('aceita dados válidos, tira espaços e descarta vazios', () => {
    const r = conferirDados({
      ...basicos,
      narrativa: '  O cliente pagou.  ',
      rito: '',
      vara: null,
    });
    expect(r.erros).toEqual([]);
    expect(r.dados).toEqual({ ...basicos, narrativa: 'O cliente pagou.' });
  });

  it('exige os obrigatórios', () => {
    expect(conferirDados({ area: 'Civil' }).erros).toEqual([
      'Informe: Posição processual.',
      'Informe: Tipo de ação ou peça.',
    ]);
  });

  it('recusa campo desconhecido, opção fora da lista, data e tamanho inválidos', () => {
    const r = conferirDados({
      ...basicos,
      inventado: 'x',
      urgencia: 'Altíssima',
      dataFato: '10/01/2026',
      rito: 'x'.repeat(201),
      narrativa: 5 as unknown as string,
    });
    expect(r.erros).toEqual([
      'Campo desconhecido: inventado.',
      'Grau de urgência: opção inválida.',
      'Data do fato gerador: data inválida.',
      'Rito ou procedimento: até 200 caracteres.',
      'Narrativa livre (versão do cliente): valor inválido.',
    ]);
  });

  it('monta o texto do caso por aba, sem a aba Consulta IA', () => {
    const texto = textoDoCaso(
      {
        ...basicos,
        dataFato: '2026-01-10',
        narrativa: 'Contrato não pago.',
        resultadoDesejado: 'Petição inicial',
      },
      'Maria Exemplo',
    );
    expect(texto).toBe(
      [
        '## Dados gerais',
        '- Posição processual: Polo ativo',
        '- Área do direito: Civil',
        '- Tipo de ação ou peça: Ação de cobrança',
        '- Data do fato gerador: 10/01/2026',
        '',
        '## Partes',
        '- Cliente: Maria Exemplo',
        '',
        '## Fatos',
        '- Narrativa livre (versão do cliente): Contrato não pago.',
      ].join('\n'),
    );
    expect(texto).not.toContain('Petição inicial');
  });
});

describe('Anamnese: pedido para a IA', () => {
  it('junta o caso, a ação rápida e a aba Consulta IA', () => {
    const texto = pedidoParaIa(
      {
        ...basicos,
        resultadoDesejado: 'Petição inicial',
        tom: 'Assertivo',
        instrucao: 'Pedir tutela.',
      },
      null,
      'peca',
    );
    expect(texto).toContain('# Dados do caso\n\n## Dados gerais');
    expect(texto.split('# Pedido\n\n')[1]).toBe(
      [
        ACOES_RAPIDAS.peca,
        'Resultado desejado: Petição inicial.',
        'Tom e estilo: Assertivo.',
        'Instrução adicional: Pedir tutela.',
      ].join('\n'),
    );
  });

  it('sem pedido nenhum, pede a estratégia processual', () => {
    expect(pedidoParaIa(basicos, null).endsWith(ACOES_RAPIDAS.estrategia)).toBe(
      true,
    );
  });
});
