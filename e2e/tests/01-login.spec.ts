import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

test.describe('Login', () => {
  for (const cliente of ['master', 'completo', 'financeiro', 'juridico'] as const) {
    test(`usuário de "${cliente}" entra no sistema e cai no Início`, async ({ page }) => {
      await loginPelaTela(page, cliente);
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(page.getByText('Início').first()).toBeVisible();
    });
  }

  test('senha errada mostra mensagem e não entra', async ({ page }) => {
    await loginPelaTela(page, 'completo', 'senha-errada');
    await expect(page.getByText(/senha incorreta/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('cliente suspenso não consegue entrar', async ({ page }) => {
    await loginPelaTela(page, 'suspenso');
    await expect(page.getByText(/suspenso ou inativo/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('rota interna sem login volta para a tela de login', async ({ page }) => {
    await page.goto('/financeiro/receitas/consulta');
    await expect(page).toHaveURL(/\/login/);
  });
});
