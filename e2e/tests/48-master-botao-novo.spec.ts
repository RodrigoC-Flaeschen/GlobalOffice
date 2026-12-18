import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Login master (Qualidata): tem acesso total, como na API. O menu dela é fixo, com
 * chaves próprias e sem permissões por tela, e as telas escondiam o botão Novo
 * (Cadastro de Pessoas, Empresas, Escritórios, Estrutura Organizacional) e o campo de
 * incluir das tabelas auxiliares. Aqui conferimos que eles voltaram.
 */
test.describe('Login master vê o botão Novo', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'master');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  for (const [tela, endereco, botao] of [
    ['Cadastro de Pessoas', '/cadastros/pessoas', /^Novo$/],
    ['Empresas', '/cadastros/empresas', /^Nova$/],
    ['Escritórios', '/cadastros/escritorios', /^Novo$/],
    ['Estrutura Organizacional', '/cadastros/estrutura-organizacional', /^Novo$/],
  ] as const) {
    test(tela, async ({ page }) => {
      await page.goto(endereco);
      await expect(page.locator('main').getByRole('button', { name: botao })).toBeVisible();
    });
  }

  test('Tabela de Profissões mostra o campo de incluir', async ({ page }) => {
    await page.goto('/tabelas/profissoes');
    await expect(page.getByPlaceholder(/Digite a descrição d[ao] nov[ao]/i)).toBeVisible();
  });
});
