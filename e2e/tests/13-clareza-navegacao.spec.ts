import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';
import { CLIENTES } from './dados-teste';

/**
 * Etapa B da revisão de design: cliente no topo, busca rápida,
 * "em desenvolvimento" x "página não encontrada" e rótulos legíveis.
 */
test.describe('Clareza e navegação', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('o topo mostra o nome do cliente logado', async ({ page }) => {
    await expect(page.locator('header').getByText(CLIENTES.completo.nome, { exact: true })).toBeVisible();
  });

  test('busca rápida (Ctrl+K) acha a tela e abre com Enter', async ({ page }) => {
    await page.keyboard.press('Control+k');
    const busca = page.getByRole('combobox', { name: 'Buscar telas e clientes' });
    await expect(busca).toBeFocused();
    await busca.fill('consulta receitas');
    await expect(page.getByRole('option').first()).toContainText('Consulta Receitas');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/financeiro\/receitas\/consulta/);
  });

  test('endereço que não existe mostra "Página não encontrada", sem o endereço técnico', async ({ page }) => {
    await page.goto('/financeiro/tela-que-nao-existe');
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ir para o Início' })).toBeVisible();
    await expect(page.getByText('/financeiro/tela-que-nao-existe')).toHaveCount(0);
  });

  test('tela do menu ainda sem desenvolvimento mostra o nome dela', async ({ page }) => {
    // Controle de acesso (Administrativo › Controladoria) está no menu, mas a tela ainda não existe.
    await page.goto('/administrativo/controladoria/acesso');
    await expect(page.getByText('Esta tela está em desenvolvimento')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Página não encontrada');
  });

  test('rótulos dos campos em letra normal', async ({ page }) => {
    await page.goto('/cadastros/impostos');
    await page.getByRole('button', { name: /Novo/ }).first().click();
    const rotulo = page.getByRole('dialog').locator('label', { hasText: 'Descrição' }).first();
    await expect(rotulo).toHaveCSS('text-transform', 'none');
    await expect(rotulo).toHaveCSS('font-size', '12px');
  });
});

test.describe('Busca rápida respeita os módulos contratados', () => {
  test('cliente sem Financeiro não encontra telas do Financeiro', async ({ page }) => {
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('header').getByText(CLIENTES.juridico.nome, { exact: true })).toBeVisible();

    const busca = page.getByRole('combobox', { name: 'Buscar telas e clientes' });
    await busca.fill('Consulta Receitas');
    await expect(page.getByText('Nada encontrado para “Consulta Receitas”.')).toBeVisible();
    await expect(page.getByRole('option')).toHaveCount(0);
  });
});
