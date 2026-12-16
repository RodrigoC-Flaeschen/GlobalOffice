import {
  dataExtenso,
  enderecoEmLinha,
  preencherModelo,
  tabelaHtml,
  valorEExtenso,
} from './peticao';

describe('Gerar petição', () => {
  it('preenche as variáveis conhecidas e escapa o texto', () => {
    const html =
      '<p>{NOME_DEVEDOR} deve {VALOR_DIVIDA} ({VALOR_DIVIDA_EXTENSO}). {OUTRA}</p>';
    expect(
      preencherModelo(html, {
        NOME_DEVEDOR: 'Ana <b>Teste</b> & Cia',
        VALOR_DIVIDA: 'R$ 10,00',
        VALOR_DIVIDA_EXTENSO: null,
      }),
    ).toBe(
      '<p>Ana &lt;b&gt;Teste&lt;/b&gt; &amp; Cia deve R$ 10,00 (). {OUTRA}</p>',
    );
  });

  it('tabelas entram como HTML', () => {
    const tabela = tabelaHtml(
      ['Vencimento', 'Valor'],
      [['10/04/2025', 'R$ 1,00']],
    );
    expect(preencherModelo('{TABELA_DIVIDA}', { TABELA_DIVIDA: tabela })).toBe(
      tabela,
    );
    expect(tabela).toContain(
      '<td style="border:1px solid #999;padding:4px 8px">10/04/2025</td>',
    );
    expect(tabelaHtml(['A'], [])).toBe('');
  });

  it('endereço numa linha e data por extenso', () => {
    expect(
      enderecoEmLinha({
        endereco: 'Rua A',
        numero: '10',
        bairro: 'Centro',
        cidade: 'Brasília',
        uf: 'DF',
        cep: '70000-000',
      }),
    ).toBe('Rua A, 10 - Centro - Brasília/DF - CEP 70000-000');
    expect(enderecoEmLinha({})).toBe('');
    expect(dataExtenso('2026-12-01')).toBe('1 de dezembro de 2026');
  });

  it('valor com extenso', () => {
    const { valor, extenso } = valorEExtenso(350.75);
    expect(valor).toMatch(/R\$\s350,75/);
    expect(extenso).toBe(
      'trezentos e cinquenta reais e setenta e cinco centavos',
    );
    expect(valorEExtenso(null)).toEqual({ valor: '', extenso: '' });
  });
});
