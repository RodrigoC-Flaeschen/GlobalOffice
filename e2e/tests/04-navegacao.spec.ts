import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * "Fumaça": abre as principais telas de cada módulo e confere que carregam sem
 * erro de JavaScript nem erro 500 da API.
 */
const TELAS = [
  '/dashboard',
  '/cadastros/pessoas',
  '/financeiro/receitas/consulta',
  '/financeiro/despesas/consulta',
  '/administrativo/agenda-geral',
  '/administrativo/controladoria/tarefas-consulta',
  '/administrativo/controladoria/kanban',
];

test('Demo Completo navega pelas telas principais sem erros', async ({ page }) => {
  const errosJs: string[] = [];
  const erros500: string[] = [];
  page.on('pageerror', (e) => errosJs.push(e.message));
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 500) erros500.push(`${r.status()} ${r.url()}`);
  });

  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);

  for (const tela of TELAS) {
    await test.step(tela, async () => {
      await page.goto(tela);
      await page.waitForLoadState('networkidle');
      await expect(page).not.toHaveURL(/\/login/);
    });
  }

  expect(errosJs, 'erros de JavaScript nas telas').toEqual([]);
  expect(erros500, 'respostas 500 da API').toEqual([]);
});
