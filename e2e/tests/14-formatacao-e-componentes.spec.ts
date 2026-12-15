import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Comportamento dos componentes padrão e da formatação brasileira
 * (pedido do Agente de testes no PR das etapas A e B do design).
 */
test.describe('Formatação e componentes padrão', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('Consulta de Receitas mostra R$ e datas no padrão brasileiro, e status com texto amigável', async ({ page }) => {
    await page.goto('/financeiro/receitas/consulta');
    await page.waitForLoadState('networkidle');
    const linhas = page.locator('table tbody tr');
    await expect(linhas.first()).toBeVisible();

    const primeira = linhas.first().locator('td');
    // Data dd/mm/aaaa, nunca o formato cru da API (aaaa-mm-dd).
    await expect(primeira.nth(0)).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
    // Valor "R$ 1.234,56": separador de milhar, vírgula e sempre 2 casas.
    const valores = await page.locator('table tbody td').allInnerTexts();
    const moeda = valores.filter((t) => t.trim().startsWith('R$'));
    expect(moeda.length).toBeGreaterThan(0);
    for (const v of moeda) expect(v.trim()).toMatch(/^R\$ -?\d{1,3}(\.\d{3})*,\d{2}$/);

    // O banco guarda "aberto"; a tela nunca mostra o valor cru.
    await expect(page.getByText('Em aberto', { exact: true }).first()).toBeVisible();
    await expect(page.locator('table tbody').getByText('aberto', { exact: true })).toHaveCount(0);
  });

  test('janela: Shift+Tab fica dentro, Esc fecha e o cursor volta ao botão que abriu', async ({ page }) => {
    await page.goto('/cadastros/impostos');
    const novo = page.getByRole('button', { name: /Novo/ }).first();
    await novo.click();
    const janela = page.getByRole('dialog', { name: 'Novo Imposto' });
    await expect(janela).toBeVisible();

    for (let i = 0; i < 15; i++) await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);

    await page.keyboard.press('Escape');
    await expect(janela).toHaveCount(0);
    await expect(novo).toBeFocused();
  });

  test('confirmação de exclusão: começa em "Cancelar", Esc não exclui e o clique duplo exclui uma vez só', async ({ page }) => {
    await page.goto('/tabelas/areas');
    const nome = `Área teste ${Date.now()}`;
    await page.getByPlaceholder(/Digite a descrição da nova área/).fill(nome);
    await page.getByRole('button', { name: 'Adicionar' }).click();
    const linha = page.locator('tr', { hasText: nome });
    await expect(linha).toBeVisible();

    // Esc fecha a confirmação sem excluir.
    await linha.getByTitle('Excluir').click();
    const confirmacao = page.getByRole('dialog', { name: 'Confirmar exclusão' });
    await expect(confirmacao).toBeVisible();
    await expect(confirmacao.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(confirmacao).toHaveCount(0);
    await expect(linha).toBeVisible();

    // Clique duplo no "Excluir" da confirmação: um pedido de exclusão só.
    const exclusoes: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'DELETE' && r.url().includes('/tabelas/areas/')) exclusoes.push(r.url());
    });
    await linha.getByTitle('Excluir').click();
    await confirmacao.getByRole('button', { name: 'Excluir' }).dblclick();
    await expect(linha).toHaveCount(0);
    expect(exclusoes).toHaveLength(1);
  });

  test('lista vazia da busca oferece "Limpar busca"', async ({ page }) => {
    await page.goto('/tabelas/areas');
    // Precisa de pelo menos uma área: com a tabela vazia a mensagem é outra ("Nenhuma área cadastrada").
    const nome = `Área busca ${Date.now()}`;
    await page.getByPlaceholder(/Digite a descrição da nova área/).fill(nome);
    await page.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.locator('tr', { hasText: nome })).toBeVisible();

    const busca = page.getByPlaceholder('Pesquisar...');
    await busca.fill('zzz-nada-com-este-nome');
    await expect(page.getByText('Nenhum resultado para "zzz-nada-com-este-nome"')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar busca' }).click();
    await expect(busca).toHaveValue('');

    // Limpa a área criada pelo teste.
    await page.locator('tr', { hasText: nome }).getByTitle('Excluir').click();
    await page.getByRole('dialog', { name: 'Confirmar exclusão' }).getByRole('button', { name: 'Excluir' }).click();
    await expect(page.locator('tr', { hasText: nome })).toHaveCount(0);
  });
});
