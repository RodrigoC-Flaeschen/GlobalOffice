import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa A da comparação com o sistema antigo (Administrativo e Financeiro):
 * Controle de acesso, Trocar executor, Consulta de boletos e Encerrar contrato.
 *
 * Trocar executor, boletos e contratos usam respostas simuladas no navegador (page.route),
 * para não mexer nos dados de quem usa a homologação.
 */
const json = (route: Route, corpo: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });

test.describe('Ajustes do Administrativo e do Financeiro', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('Controle de acesso mostra o login que acabou de ser feito', async ({ page }) => {
    await page.goto('/administrativo/controladoria/acesso');
    await expect(page.getByRole('heading', { name: 'Controle de Acesso' })).toBeVisible();
    await expect(page.getByText('Nenhum acesso no período')).toHaveCount(0);
    await expect(page.locator('tbody tr').first()).toBeVisible();

    await page.getByLabel('Resumo por usuário').click();
    await expect(page.getByLabel('Resumo por usuário')).toBeChecked();
    await expect(page.getByRole('columnheader', { name: 'Acessos' })).toBeVisible();
  });

  test('Trocar executor pede os dois usuários e mostra o que foi passado', async ({ page }) => {
    let corpo: Record<string, string> | null = null;
    await page.route('**/api/v1/users/trocar-executor', (route) => {
      corpo = route.request().postDataJSON();
      return json(route, { success: true, data: { de: 'Fulano', para: 'Beltrano', resultado: [{ descricao: 'Tarefas (executor)', registros: 3 }] } });
    });

    await page.goto('/usuarios');
    await page.getByRole('button', { name: 'Trocar executor' }).click();
    const janela = page.getByRole('dialog', { name: 'Trocar executor' });
    await expect(janela).toBeVisible();

    // Sem escolher, avisa e não envia.
    await janela.getByRole('button', { name: 'Confirmar troca' }).click();
    await expect(janela.getByRole('alert')).toBeVisible();
    expect(corpo).toBeNull();

    const de = janela.getByLabel('Do usuário');
    await de.selectOption({ index: 1 });
    const escolhido = await de.inputValue();
    // Quem sai não aparece na lista de destino.
    await expect(janela.getByLabel('Para o usuário').locator(`option[value="${escolhido}"]`)).toHaveCount(0);
    await janela.getByLabel('Para o usuário').selectOption({ index: 1 });
    await janela.getByRole('button', { name: 'Confirmar troca' }).click();

    await expect(janela.getByText('3 registros passaram de Fulano para Beltrano')).toBeVisible();
    expect(corpo!.deUserId).toBe(escolhido);
  });

  test('Consulta de boletos lista os boletos e filtra pela situação', async ({ page }) => {
    await page.route('**/api/v1/financeiro/boletos', (route) =>
      json(route, [
        { id: 1, clienteNome: 'Cliente Aberto E2E', valor: 150, dataEmissao: '2026-12-01', vencimento: '2026-12-20', status: 'Aberto' },
        { id: 2, clienteNome: 'Cliente Pago E2E', valor: 90, dataEmissao: '2026-11-01', vencimento: '2026-11-20', status: 'Pago' },
      ]),
    );
    await page.goto('/financeiro/boletos/consulta');
    await expect(page.getByText('Cliente Aberto E2E')).toBeVisible();
    await expect(page.getByText('Cliente Pago E2E')).toBeVisible();

    await page.getByLabel('Quitados').click();
    await expect(page.getByLabel('Quitados')).toBeChecked();
    await expect(page.getByText('Cliente Pago E2E')).toBeVisible();
    await expect(page.getByText('Cliente Aberto E2E')).toHaveCount(0);
  });

  test('Encerrar contrato grava a situação "encerrado"', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/financeiro/contratos', (route) =>
      route.request().method() === 'GET'
        ? json(route, [{ id: 'e2e-contrato', numero: 'E2E-1', cliente: 'Cliente Contrato E2E', dataInicio: '2026-01-01', dataFim: null, status: 'ativo' }])
        : route.continue(),
    );
    await page.route('**/api/v1/financeiro/contratos/e2e-contrato', (route) => {
      enviado = route.request().postDataJSON();
      return json(route, { id: 'e2e-contrato', status: 'encerrado' });
    });

    await page.goto('/financeiro/contratos/cadastro');
    await expect(page.getByText('Cliente Contrato E2E')).toBeVisible();
    await page.getByRole('button', { name: 'Encerrar contrato' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click();
    await expect.poll(() => enviado).toEqual({ status: 'encerrado' });
  });
});
