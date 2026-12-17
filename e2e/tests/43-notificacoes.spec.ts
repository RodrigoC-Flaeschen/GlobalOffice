import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Sininho de notificações no topo: contador de não lidas, lista, abrir o aviso
 * (marca como lido e vai para a tela) e marcar todas como lidas.
 * A lista é simulada no navegador (page.route).
 */
const json = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data: corpo }) });

test('Sininho: mostra os avisos, abre a tela do aviso e marca como lido', async ({ page }) => {
  const lidas: string[] = [];
  const itens = [
    { id: 1, titulo: 'Novo lead no CRM', texto: 'Maria Souza (origem: Site)', link: '/dashboard', lidaEm: null, createdAt: new Date().toISOString() },
    { id: 2, titulo: 'Aviso antigo', texto: null, link: null, lidaEm: '2026-12-01T10:00:00Z', createdAt: '2026-12-01T09:00:00Z' },
  ];
  await page.route('**/api/v1/notificacoes/nao-lidas', (route) => json(route, { naoLidas: lidas.length ? 0 : 1 }));
  await page.route('**/api/v1/notificacoes', (route) => json(route, { naoLidas: lidas.length ? 0 : 1, itens }));
  await page.route('**/api/v1/notificacoes/*/lida', (route) => {
    lidas.push(route.request().url());
    return json(route, { naoLidas: 0 }, 201);
  });

  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  const sino = page.getByRole('button', { name: 'Notificações: 1 não lidas' });
  await expect(sino).toBeVisible();
  await sino.click();
  const painel = page.getByRole('dialog', { name: 'Notificações' });
  await expect(painel).toContainText('Maria Souza (origem: Site)');
  await expect(painel).toContainText('Aviso antigo');

  await painel.getByRole('button', { name: /Novo lead no CRM/ }).click();
  await expect.poll(() => lidas.some((u) => u.endsWith('/notificacoes/1/lida'))).toBe(true);
  await expect(page.getByRole('button', { name: 'Notificações', exact: true })).toBeVisible();
});
