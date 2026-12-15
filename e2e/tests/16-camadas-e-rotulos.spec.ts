import { test, expect, type Page } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa D da revisão de design: camadas da tela e rótulos dos campos.
 * - Toda janela abre na frente do cabeçalho e do menu (antes, algumas abriam por trás).
 * - Cada rótulo está ligado ao seu campo no próprio código: clicar no rótulo leva ao campo
 *   e o leitor de tela lê o nome do campo.
 */

/** O ponto central do cabeçalho está coberto pela janela aberta? */
async function janelaCobreCabecalho(page: Page) {
  return page.evaluate(() => {
    const topo = document.querySelector('header');
    const janela = document.querySelector('[role="dialog"]');
    if (!topo || !janela) return false;
    const r = topo.getBoundingClientRect();
    const noPonto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!noPonto && janela.contains(noPonto);
  });
}

test.describe('Camadas e rótulos', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('a janela de novo perfil abre na frente do cabeçalho', async ({ page }) => {
    await page.goto('/usuarios/perfis');
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await janelaCobreCabecalho(page)).toBe(true);
  });

  test('clicar no rótulo leva ao campo, e o campo tem o nome do rótulo', async ({ page }) => {
    await page.goto('/cadastros/taxas');
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const janela = page.getByRole('dialog');
    await expect(janela).toBeVisible();
    expect(await janelaCobreCabecalho(page)).toBe(true);

    await janela.locator('label', { hasText: /^Descrição$/ }).click();
    await expect(janela.getByLabel('Descrição', { exact: true })).toBeFocused();
    await expect(janela.getByRole('textbox', { name: 'Código', exact: true })).toBeVisible();

    // Os rótulos foram ligados no código da tela, e não pela rede de segurança automática
    // (que gera ids "go-campo-N").
    const soltos = await janela.locator('label[for^="go-campo-"]').count();
    expect(soltos).toBe(0);
  });
});
