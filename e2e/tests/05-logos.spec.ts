import { test, expect, Page } from '@playwright/test';
import { loginPelaTela } from './helpers';

// Confere se a imagem carregou de verdade (e não só se a tag <img> existe).
async function imagemCarregou(page: Page, seletor: string) {
  const img = page.locator(`${seletor} >> visible=true`).first();
  await expect(img).toBeVisible();
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
}

test.describe('Logos e ícone da aba', () => {
  test('tela de login mostra a logo e a aba tem título e favicon', async ({ page, request }) => {
    await page.goto('/login');
    await imagemCarregou(page, 'img[alt="Global Office"]');
    await expect(page).toHaveTitle('Global Office');
    const favicon = await request.get('/favicon.ico');
    expect(favicon.ok()).toBe(true);
  });

  test('menu aberto mostra só a logo do Global Office; recolhido, só o "Q"', async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await imagemCarregou(page, 'aside img[alt="Global Office"]');
    await expect(page.locator('aside img[alt="Qualidata"]')).toHaveCount(0);

    // Recolhe o menu e tira o mouse de cima dele (passar o mouse abre o menu de novo)
    await page.getByLabel('Abrir ou recolher o menu').click();
    await page.mouse.move(900, 400);
    await imagemCarregou(page, 'aside img[alt="Qualidata"]');
    await expect(page.locator('aside img[alt="Global Office"]')).toHaveCount(0);
  });
});
