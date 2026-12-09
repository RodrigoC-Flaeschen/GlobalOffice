import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Marcações J/F/A da tela "Menu do Sistema": um item de menu genérico marcado com um
 * módulo aparece para quem contratou esse módulo, e a API daquela tela também libera
 * o acesso (menu e tela nunca divergem). Módulo não marcado nem contratado continua bloqueado.
 */
test.describe('Marcações J/F/A valem no menu e na API', () => {
  test.describe.configure({ mode: 'serial' });

  let configOriginal: Record<string, unknown> = {};

  test.beforeAll(async ({ request }) => {
    const master = await tokenDaApi(request, 'master');
    const res = await request.get('/api/v1/sistema-config/menu-sistema', { headers: auth(master) });
    configOriginal = ((await res.json()).data as Record<string, unknown>) ?? {};
  });

  test.afterAll(async ({ request }) => {
    const master = await tokenDaApi(request, 'master');
    await request.put('/api/v1/sistema-config/menu-sistema', { headers: auth(master), data: configOriginal });
  });

  async function salvarMarcacao(request: import('@playwright/test').APIRequestContext, sistemas: string[]) {
    const master = await tokenDaApi(request, 'master');
    const res = await request.put('/api/v1/sistema-config/menu-sistema', {
      headers: auth(master),
      data: {
        cadastros: [
          { key: 'advogados', label: 'Advogados', sistemas },
          { key: 'pessoas', label: 'Pessoas / Clientes', sistemas: ['juridico', 'financeiro', 'administrativo'] },
        ],
        financeiro: [{ key: 'receitas-consulta', label: 'Consulta Receitas', subgroup: 'Receitas' }],
      },
    });
    expect(res.ok(), 'salvar Menu do Sistema').toBeTruthy();
  }

  test('Advogados marcado só com J: cliente só Financeiro não vê no menu e a API bloqueia', async ({ request }) => {
    await salvarMarcacao(request, ['juridico']);
    const token = await tokenDaApi(request, 'financeiro');
    const menu = await request.get('/api/v1/me/menu', { headers: auth(token) });
    expect(JSON.stringify((await menu.json()).data.items)).not.toContain('Advogados');
    const api = await request.get('/api/v1/cadastros/advogados', { headers: auth(token) });
    expect(api.status()).toBe(403);
  });

  test('Advogados marcado com J e F: cliente só Financeiro vê no menu e a tela funciona', async ({ page, request }) => {
    await salvarMarcacao(request, ['juridico', 'financeiro']);
    const token = await tokenDaApi(request, 'financeiro');
    const api = await request.get('/api/v1/cadastros/advogados', { headers: auth(token) });
    expect(api.status()).toBe(200);

    await loginPelaTela(page, 'financeiro');
    await expect(page).toHaveURL(/\/dashboard/);
    const aside = page.locator('aside');
    await aside.getByText('Cadastros', { exact: true }).first().click();
    await expect(aside.getByText('Advogados', { exact: true })).toBeVisible();
  });

  test('marcação não libera módulo de outra área: cliente só Financeiro segue sem Administrativo', async ({ request }) => {
    await salvarMarcacao(request, ['juridico', 'financeiro']);
    const token = await tokenDaApi(request, 'financeiro');
    const res = await request.get('/api/v1/administrativo/tarefas', { headers: auth(token) });
    expect(res.status()).toBe(403);
  });
});
