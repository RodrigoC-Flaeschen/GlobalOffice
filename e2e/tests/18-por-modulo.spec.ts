import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa F da revisão de design: melhorias por módulo.
 * - Financeiro: totais no topo da Consulta de Receitas e status único da nota fiscal.
 * - Administrativo: "Mover para…" no cartão do Kanban (funciona sem arrastar) e semáforo de prazo.
 *
 * As listas vêm simuladas no navegador (page.route), sem mexer no banco.
 */
const ehListagem = (route: Route) => route.request().method() === 'GET';
const responderJson = (route: Route, corpo: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });

/** Data "aaaa-mm-dd" a `dias` de hoje. */
const dia = (dias: number) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const receita = (id: number, campos: Record<string, unknown>) => ({
  id, data: dia(-30), numeroDocumento: `R${id}`, cliente: `Cliente ${id}`, status: 'aberto', situacao: 'Pendente',
  transmitida: false, tipoDocumento: 'nfse', totalLiquido: 0, totalRecebido: 0, totalAberto: 0, totalVencido: 0, ...campos,
});

test.describe('Melhorias por módulo', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('Consulta de Receitas mostra os totais no topo e o status da nota em palavras', async ({ page }) => {
    await page.route('**/api/v1/financeiro/receitas**', (route) =>
      ehListagem(route) && new URL(route.request().url()).pathname.endsWith('/receitas')
        ? responderJson(route, [
            receita(1, { totalLiquido: 1000, totalRecebido: 400, totalAberto: 600, totalVencido: 600 }),
            receita(2, { totalLiquido: 500, totalRecebido: 500, status: 'quitado', transmitida: true, situacao: 'Transmitida' }),
            receita(3, { totalLiquido: 300, totalAberto: 300 }),
            // Cancelada não entra nos totais.
            receita(4, { totalLiquido: 9999, totalAberto: 9999, status: 'cancelado', situacao: 'Cancelada' }),
          ])
        : route.continue(),
    );
    await page.goto('/financeiro/receitas/consulta');

    const totais = page.getByRole('region', { name: 'Totais' });
    const quadro = (nome: string) => totais.locator('div').filter({ has: page.getByText(nome, { exact: true }) }).first();
    await expect(quadro('Total')).toContainText('R$ 1.800,00');
    await expect(quadro('Recebido')).toContainText('R$ 900,00');
    await expect(quadro('A receber')).toContainText('R$ 900,00');
    await expect(quadro('Vencido')).toContainText('R$ 600,00');

    const linha = (doc: string) => page.locator('tbody tr', { hasText: doc });
    await expect(quadro('Total')).toContainText('3 títulos');
    await expect(linha('Cliente 2').getByText('Emitida', { exact: true })).toBeVisible();
    await expect(linha('Cliente 1').getByText('Pendente', { exact: true })).toBeVisible();
    await expect(linha('Cliente 4').getByText('Cancelada', { exact: true })).toBeVisible();
  });

  test('Kanban: "Mover para…" leva o cartão para outra coluna sem arrastar, e o prazo tem semáforo', async ({ page }) => {
    const movidos: unknown[] = [];
    await page.route('**/api/v1/administrativo/tarefas**', (route) => {
      const req = route.request();
      if (req.method() === 'PUT') {
        movidos.push(req.postDataJSON());
        return responderJson(route, {});
      }
      if (ehListagem(route) && new URL(req.url()).pathname.endsWith('/tarefas')) {
        return responderJson(route, [
          { id: 71, clienteNome: 'Cliente Atrasado', tipoTarefa: 'Petição', prazo: dia(-1), statusKanban: 'novas' },
          { id: 72, clienteNome: 'Cliente Hoje', tipoTarefa: 'Audiência', prazo: dia(0), statusKanban: 'novas' },
        ]);
      }
      return route.continue();
    });
    await page.goto('/administrativo/controladoria/kanban');

    const novas = page.getByRole('region', { name: 'Coluna Novas' });
    const andamento = page.getByRole('region', { name: 'Coluna Andamento' });
    await expect(novas.getByText('Venceu ontem')).toBeVisible();
    await expect(novas.getByText('Vence hoje')).toBeVisible();

    await page.getByLabel('Mover tarefa de Cliente Atrasado para').selectOption('andamento');
    await expect(andamento.getByText('Cliente Atrasado')).toBeVisible();
    await expect(novas.getByText('Cliente Atrasado')).toHaveCount(0);
    await expect.poll(() => movidos).toEqual([{ statusKanban: 'andamento' }]);
    // Mover não abre a janela da tarefa.
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
