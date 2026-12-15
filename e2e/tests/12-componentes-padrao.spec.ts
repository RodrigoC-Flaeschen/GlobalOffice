import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Componentes padrão do sistema (etapa A da revisão de design):
 * janela (modal) com teclado, etiqueta de status com texto amigável e
 * cor principal igual ao azul do logo.
 */
test.describe('Componentes padrão', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('janela abre com o cursor no primeiro campo, segura o Tab e fecha com Esc', async ({ page }) => {
    await page.goto('/cadastros/impostos');
    await page.getByRole('button', { name: /Novo/ }).first().click();

    const janela = page.getByRole('dialog', { name: 'Novo Imposto' });
    await expect(janela).toBeVisible();
    await expect(janela.getByPlaceholder('Ex: IR')).toBeFocused();

    // O Tab dá a volta dentro da janela, sem ir para a tela de trás.
    for (let i = 0; i < 25; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('status da receita aparece na linguagem do escritório', async ({ page }) => {
    await page.goto('/financeiro/receitas/consulta');
    await page.waitForLoadState('networkidle');
    // O banco guarda "aberto"; a tela mostra "Em aberto".
    await expect(page.getByText('Em aberto', { exact: true }).first()).toBeVisible();
  });

  test('cor principal do sistema é o azul do logo', async ({ page }) => {
    const azul = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-brand-500').trim().toLowerCase(),
    );
    expect(azul).toBe('#1e6fd9');
  });
});
