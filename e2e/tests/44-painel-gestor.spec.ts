import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa E: Painel do gestor (Administrativo > Controladoria). Os dados vêm simulados
 * no navegador (page.route); a regra de cada número é coberta no teste de integração.
 */
const json = (route: Route, corpo: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: corpo }) });

const meses = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
const PAINEL = {
  hoje: '2026-12-17',
  modulos: { juridico: true, financeiro: false },
  dia: [
    { hora: '09:30', tipo: 'agenda', titulo: 'Reunião com cliente', quem: 'Bia' },
    { hora: '17:00', tipo: 'prazo', titulo: 'Prazo fatal — processo 0001234-56.2026.8.21.0001', quem: 'Ana' },
  ],
  alertas: [
    { chave: 'tarefas-sem-responsavel', titulo: 'Tarefas sem responsável', quantidade: 2, link: '/administrativo/controladoria/tarefas-consulta' },
    { chave: 'cronometros-abertos', titulo: 'Cronômetros esquecidos abertos (mais de 12 horas)', quantidade: 0, link: '/administrativo/banco-horas/cronometros' },
  ],
  juridico: {
    prazosPendentes: [{ faixa: 'Vencidos', quantidade: 1 }, { faixa: 'Hoje', quantidade: 1 }],
    processosPorArea: [{ area: 'Trabalhista', quantidade: 12 }],
    novosPorMes: meses.map((mes) => ({ mes, valor: 1 })),
    encerradosPorMes: meses.map((mes) => ({ mes, valor: 0 })),
    processosAtivos: 12,
    capturaAutomatica: 4,
    semMovimentacao90Dias: 3,
  },
  produtividade: {
    tarefas: [{ pessoa: 'Ana', concluidasNoMes: 5, emAberto: 2, atrasadas: 1 }],
    atendimentos: [{ pessoa: 'Bia', quantidade: 7 }],
    prazos: [{ pessoa: 'Ana', pendentes: 2, vencidos: 1, cumpridosNoMes: 3 }],
  },
  financeiro: null,
};

test('Painel do gestor: dia, alertas e blocos conforme os módulos', async ({ page }) => {
  await page.route('**/api/v1/me/menu', async (route) => {
    const res = await route.fetch();
    const corpo = await res.json();
    const menu = corpo.data ?? corpo;
    const grupo = menu.items.find((i: { children?: unknown[] }) => Array.isArray(i.children));
    grupo.children.push({
      key: 'painel-gestor',
      label: 'Painel do Gestor',
      path: '/administrativo/controladoria/painel-gestor',
      permissions: { canView: true, canCreate: false, canEdit: false, canDelete: false },
    });
    await route.fulfill({ response: res, json: corpo });
  });
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.route('**/api/v1/painel-gestor', (route) => json(route, PAINEL));

  await page.goto('/administrativo/controladoria/painel-gestor');
  await expect(page.getByRole('heading', { name: 'Painel do gestor' })).toBeVisible();
  const hoje = page.getByRole('region', { name: 'Hoje' });
  await expect(hoje).toContainText('09:30');
  await expect(hoje).toContainText('Reunião com cliente');

  const alertas = page.getByRole('region', { name: 'Alertas críticos e urgentes' });
  await expect(alertas.getByRole('link', { name: /Tarefas sem responsável/ })).toHaveAttribute('href', '/administrativo/controladoria/tarefas-consulta');
  await expect(alertas).not.toContainText('Cronômetros esquecidos'); // zerado não aparece

  await expect(page.getByRole('region', { name: 'Jurídico' })).toContainText('Sem movimentação há 90 dias');
  await expect(page.getByRole('region', { name: 'Produtividade' })).toContainText('Ana');
  // Sem o Financeiro contratado, o bloco não aparece.
  await expect(page.getByRole('region', { name: 'Financeiro' })).toHaveCount(0);
});
