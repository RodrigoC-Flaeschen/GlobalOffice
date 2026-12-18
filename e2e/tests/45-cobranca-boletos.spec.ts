import { test, expect, type Route } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Etapa F (parte sem banco): pedido de autorização do gerente ao alterar o valor de um
 * boleto (respostas da API simuladas: a regra está no teste de integração) e o cadastro
 * dos planos em Financeiro > Configurações > Configurar ASAAS (API real).
 */
const json = (route: Route, status: number, corpo: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });

const BOLETO = {
  id: 77,
  dataEmissao: '2026-12-01',
  clienteNome: 'Cliente da autorização',
  valor: '150.00',
  vencimento: '2026-12-20',
  status: 'Aberto',
};

test('Boleto: alterar o valor pede o login e a senha do gerente', async ({ page }) => {
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.route('**/api/v1/financeiro/boletos', (route) =>
    route.request().method() === 'GET' ? json(route, 200, { success: true, data: [BOLETO] }) : route.fallback(),
  );
  const envios: Record<string, unknown>[] = [];
  await page.route('**/api/v1/financeiro/boletos/77', (route) => {
    const corpo = route.request().postDataJSON() as Record<string, unknown>;
    envios.push(corpo);
    const autorizacao = corpo.autorizacao as { senha?: string } | undefined;
    if (!autorizacao)
      return json(route, 428, { success: false, statusCode: 428, message: 'Alterar o valor precisa da autorização de um gerente.' });
    if (autorizacao.senha !== 'certa')
      return json(route, 403, { success: false, statusCode: 403, message: 'Autorização do gerente inválida.' });
    return json(route, 200, { success: true, data: { ...BOLETO, valor: '250.00' } });
  });

  await page.goto('/financeiro/boletos/cadastro');
  await page.getByTitle('Editar').first().click();
  await page.getByLabel('Valor', { exact: true }).fill('250,00');
  await page.getByRole('button', { name: 'Gravar', exact: true }).click();

  const pedido = page.getByRole('dialog').filter({ hasText: 'Autorização do gerente' });
  await expect(pedido).toBeVisible();
  await pedido.getByLabel('Login do gerente').fill('gerente');
  await pedido.getByLabel('Senha').fill('errada');
  await pedido.getByRole('button', { name: 'Autorizar e gravar' }).click();
  await expect(pedido.getByRole('alert')).toHaveText('Autorização do gerente inválida.');
  await expect(pedido.getByLabel('Senha')).toHaveValue('');

  await pedido.getByLabel('Senha').fill('certa');
  await pedido.getByRole('button', { name: 'Autorizar e gravar' }).click();
  await expect(page.getByText('Boleto atualizado com a autorização do gerente.')).toBeVisible();
  await expect(pedido).toHaveCount(0);

  expect(envios).toHaveLength(3);
  expect(envios[0].autorizacao).toBeUndefined();
  expect(envios[2]).toMatchObject({ valor: 250, autorizacao: { login: 'gerente', senha: 'certa' } });
});

test('Configurar ASAAS: cadastra e remove um plano por módulo e modalidade', async ({ page, request }) => {
  // Começa sem o plano usado aqui (caso uma rodada anterior tenha parado no meio).
  const token = await tokenDaApi(request, 'completo');
  const url = '/api/v1/financeiro/config/asaas/planos';
  const existentes = await (await request.get(url, { headers: auth(token) })).json();
  for (const p of existentes.data ?? existentes)
    if (p.modulo === 'crm' && p.modalidade === 'trimestral')
      await request.delete(`${url}/${p.id}`, { headers: auth(token) });

  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/financeiro/config/asaas');
  await expect(page.getByRole('heading', { name: 'Configurar ASAAS' })).toBeVisible();

  await page.getByRole('button', { name: 'Novo plano' }).first().click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Gravar' }).click();
  await expect(janela.getByRole('alert')).toHaveText('Escolha o módulo e a modalidade.');
  await janela.getByLabel('Módulo *').selectOption('crm');
  await janela.getByLabel('Modalidade *').selectOption('trimestral');
  await janela.getByLabel('Descrição comercial').fill('CRM trimestral para escritórios');
  await janela.getByRole('button', { name: 'Gravar' }).click();
  await expect(page.getByText('Plano gravado.')).toBeVisible();

  const linha = page.getByRole('row').filter({ hasText: 'CRM' }).filter({ hasText: 'Trimestral' });
  await expect(linha).toContainText('Ativo');
  await linha.getByRole('button', { name: 'Remover' }).click();
  await page.getByRole('button', { name: /Confirmar|Excluir|Sim/ }).last().click();
  await expect(page.getByText('Plano removido.')).toBeVisible();
  await expect(linha).toHaveCount(0);
});
