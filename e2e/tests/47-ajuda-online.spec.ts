import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa H: Ajuda on-line (botão "?") e Novidades do sistema. A resposta da IA vem
 * simulada no navegador; o registro da pergunta está no teste de integração.
 */
test('Ajuda on-line: assunto pronto vai com a tela atual e as telas do menu', async ({ page }) => {
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  const pedidos: { pergunta: string; tela?: string; telas: string[] }[] = [];
  await page.route('**/api/v1/ajuda/perguntar', (route) => {
    pedidos.push(route.request().postDataJSON());
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: { respondida: true, resposta: '1. Abra Financeiro > Boletos > Cadastro de Boletos.\n2. Clique em Novo.', ia: 'Claude (Anthropic)' },
      }),
    });
  });

  await page.goto('/financeiro/boletos/cadastro');
  await page.getByRole('button', { name: 'Ajuda on-line' }).click();
  const ajuda = page.getByRole('dialog', { name: 'Ajuda on-line' });
  await expect(ajuda).toContainText('Você está em: Financeiro > Boletos > Cadastro de Boletos');
  await ajuda.getByRole('button', { name: 'Como emito um boleto?' }).click();
  await expect(ajuda).toContainText('2. Clique em Novo.');
  await expect(ajuda).toContainText('Resposta gerada por IA');

  expect(pedidos[0]).toMatchObject({ pergunta: 'Como emito um boleto?', tela: 'Financeiro > Boletos > Cadastro de Boletos' });
  expect(pedidos[0].telas).toContain('Financeiro > Boletos > Cadastro de Boletos');
});

test('Ajuda on-line: sem resposta, avisa que a pergunta foi registrada', async ({ page }) => {
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.route('**/api/v1/ajuda/perguntar', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { respondida: false, resposta: 'Não consegui responder agora. Sua pergunta foi registrada para a equipe da Qualidata.' } }),
    }),
  );
  await page.getByRole('button', { name: 'Ajuda on-line' }).click();
  const ajuda = page.getByRole('dialog', { name: 'Ajuda on-line' });
  await ajuda.getByLabel('Sua pergunta').fill('Como exporto o SPED?');
  await ajuda.getByLabel('Sua pergunta').press('Enter');
  await expect(ajuda).toContainText('Sua pergunta foi registrada');
});

test('Novidades: aponta versão nova até a pessoa abrir a janela', async ({ page }) => {
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.evaluate(() => localStorage.removeItem('go-novidades-vista'));
  await page.reload();
  await page.getByRole('button', { name: 'Novidades do sistema (há novidades)' }).click();
  const janela = page.getByRole('dialog').filter({ hasText: 'Novidades do sistema' });
  await expect(janela.getByRole('region').first()).toContainText('Ajuda on-line');
  await janela.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('button', { name: 'Novidades do sistema', exact: true })).toBeVisible();
});
