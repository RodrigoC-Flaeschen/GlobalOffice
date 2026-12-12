import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Sessão protegida e acessibilidade.
 */
test.describe('Sessão em cookie protegido', () => {
  test('o login não guarda tokens no navegador e a sessão volta depois de recarregar', async ({ page, context }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);

    // Nada de token no localStorage/sessionStorage (scripts não conseguem ler a sessão).
    const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    expect(guardado).not.toMatch(/token|eyJ/i);

    // O token de renovação fica num cookie HttpOnly e SameSite=Strict.
    const cookie = (await context.cookies()).find((c) => c.name === 'go_sessao');
    expect(cookie, 'cookie da sessão').toBeTruthy();
    expect(cookie!.httpOnly).toBe(true);
    expect(cookie!.sameSite).toBe('Strict');

    // Recarregar a página mantém o usuário dentro do sistema.
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Início').first()).toBeVisible();
  });
});

test.describe('Acessibilidade', () => {
  test('rótulos ligados aos campos, botões de ícone com nome e atalho "Pular para o conteúdo"', async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/financeiro/receitas/consulta');
    await page.waitForLoadState('networkidle');

    const resultado = await page.evaluate(() => {
      const campos = 'input:not([type="hidden"]), select, textarea';
      const soltos = [...document.querySelectorAll('label')].filter((l) => {
        if (l.querySelector(campos)) return false;
        if (!l.htmlFor) return true;
        return !document.getElementById(l.htmlFor);
      });
      const botoesSemNome = [...document.querySelectorAll('main button')].filter(
        (b) => !(b.textContent ?? '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title'),
      );
      return { soltos: soltos.map((l) => l.textContent?.trim()), botoesSemNome: botoesSemNome.length };
    });
    // Rótulos que não têm um campo próprio ao lado (títulos de grupo) podem ficar soltos.
    expect(resultado.soltos.length, `rótulos soltos: ${resultado.soltos.join(', ')}`).toBeLessThanOrEqual(3);
    expect(resultado.botoesSemNome).toBe(0);

    // A primeira tecla Tab mostra o atalho para pular o menu.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
  });
});
