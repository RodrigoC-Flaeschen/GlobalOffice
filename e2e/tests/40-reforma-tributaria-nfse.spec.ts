import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa B da comparação com o sistema antigo: reforma tributária (IBS/CBS) na NFS-e.
 * Configurar NFS-e (por empresa, com o bloco IBS/CBS) e os campos da reforma na
 * pessoa jurídica. As respostas da API são simuladas no navegador (page.route)
 * para não mexer nos dados de quem usa a homologação.
 */
const json = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });

test.describe('Reforma tributária na NFS-e', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('Configurar NFS-e pede o regime do Simples só para empresa do Simples e grava', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/financeiro/config/nfse', (route) =>
      json(route, {
        success: true,
        data: [
          { empresaId: 1, empresa: 'Empresa Simples E2E', principal: true, simplesNacional: true, config: null },
          { empresaId: 2, empresa: 'Empresa Presumido E2E', principal: false, simplesNacional: false, config: null },
        ],
      }),
    );
    await page.route('**/api/v1/financeiro/config/nfse/1', (route) => {
      enviado = route.request().postDataJSON();
      return json(route, { success: true, data: { ...enviado, senhaWebservice: '••••••••' } });
    });

    await page.goto('/financeiro/config/nfse');
    await expect(page.getByRole('heading', { name: 'Configuração de NFS-e' })).toBeVisible();
    await expect(page.getByLabel('Empresa', { exact: true })).toHaveValue('1');

    // Empresa do Simples: sem o regime, avisa e não grava.
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByRole('alert')).toContainText('informe o regime de apuração');
    expect(enviado).toBeNull();

    await page.getByLabel('Alíquota do ISS (%)').fill('2,5');
    await page.getByLabel('Finalidade da emissão').selectOption('0');
    await page.getByLabel('Regime de apuração do Simples Nacional').selectOption('2');
    await page.getByLabel('% total de tributos do Simples Nacional').fill('6');
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Configuração da NFS-e gravada.')).toBeVisible();
    expect(enviado).toMatchObject({ aliquotaIss: 2.5, finalidade: 0, regimeApuracaoSn: 2, percentualTributosSn: 6 });

    // Empresa fora do Simples: os campos do Simples somem.
    await page.getByLabel('Empresa', { exact: true }).selectOption('2');
    await expect(page.getByLabel('Regime de apuração do Simples Nacional')).toHaveCount(0);
    await expect(page.getByText('só se aplicam a empresas do Simples Nacional')).toBeVisible();
  });

  test('Pessoa jurídica: ente governamental aparece só com a operação, e "Outro" pede a descrição', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/pessoas', (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      enviado = route.request().postDataJSON();
      return json(route, { success: true, data: { id: 999999 } }, 201);
    });

    await page.goto('/cadastros/pessoas');
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    await page.getByRole('button', { name: 'Pessoa Jurídica' }).click();
    await page.getByLabel('Razão Social *').fill('Prefeitura Municipal E2E');

    await expect(page.getByLabel('Ente governamental', { exact: true })).toHaveCount(0);
    await page.getByLabel('Operação com ente governamental').selectOption('1');
    await page.getByLabel('Ente governamental', { exact: true }).selectOption('9');
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Descreva o ente governamental.')).toBeVisible();
    expect(enviado).toBeNull();

    await page.getByLabel('Qual ente').fill('Consórcio público');
    await page.getByLabel('Destinatário do serviço').selectOption('3');
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect.poll(() => enviado).toMatchObject({
      tipo: 'pj',
      operacaoEnteGov: '1',
      enteGov: '9',
      enteGovDescricao: 'Consórcio público',
      destinatarioServico: '3',
    });
  });
});
