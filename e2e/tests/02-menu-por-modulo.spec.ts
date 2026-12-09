import { test, expect } from '@playwright/test';
import { CLIENTES } from './dados-teste';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * O menu lateral precisa mostrar só os módulos contratados por cada cliente.
 */
test.describe('Menu conforme os módulos contratados', () => {
  for (const chave of ['master', 'completo', 'operador', 'financeiro', 'juridico'] as const) {
    const c = CLIENTES[chave];
    test(`${c.nome}: mostra ${c.modulosVisiveis.join(', ')}`, async ({ page }) => {
      await loginPelaTela(page, chave);
      await expect(page).toHaveURL(/\/dashboard/);
      const menu = page.locator('aside');
      for (const m of c.modulosVisiveis) {
        await expect(menu.getByText(m, { exact: true }).first()).toBeVisible();
      }
      for (const m of c.modulosOcultos) {
        await expect(menu.getByText(m, { exact: true })).toHaveCount(0);
      }
    });
  }
});

test.describe('Menu conforme o perfil do usuário', () => {
  test('operador só enxerga os itens liberados no perfil', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'operador');
    const res = await request.get('/api/v1/me/menu', { headers: auth(token) });
    const { items } = (await res.json()).data;
    const labels = JSON.stringify(items);
    expect(labels).toContain('Consulta Receitas');
    expect(labels).not.toContain('Quitação de Receitas');
    expect(labels).not.toContain('Usuários');

    await loginPelaTela(page, 'operador');
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
