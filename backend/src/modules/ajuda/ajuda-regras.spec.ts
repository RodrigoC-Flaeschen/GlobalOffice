import { instrucoesAjuda } from './ajuda-regras';

describe('instruções da Ajuda on-line', () => {
  it('inclui a tela atual e as telas do menu do usuário', () => {
    const t = instrucoesAjuda('Cadastro de Boletos', [
      'Financeiro > Boletos > Cadastro de Boletos',
      ' ',
    ]);
    expect(t).toContain('A pessoa está na tela: Cadastro de Boletos.');
    expect(t).toContain('- Financeiro > Boletos > Cadastro de Boletos');
    expect(t).not.toContain('- \n');
  });

  it('sem menu, não cita lista de telas', () => {
    const t = instrucoesAjuda(undefined, undefined);
    expect(t).not.toContain('Telas que este usuário enxerga');
    expect(t).toContain('Não invente telas');
  });
});
