import { test, expect, type APIRequestContext } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Botão "+" ao lado das listas de tabelas auxiliares (o mesmo do Jurídico), agora também
 * no Financeiro, no Administrativo e nos Cadastros: cadastra o item na hora, sem sair da
 * tela, e o item já fica escolhido. O Enter na janelinha grava só o item, não a tela de trás.
 * Os itens criados levam uma marca única e são excluídos no fim.
 */
const marca = () => `E2E ${Date.now().toString(36)}`;

async function excluirItem(request: APIRequestContext, token: string, tipo: string, descricao: string) {
  const r = await request.get(`/api/v1/tabelas/${tipo}`, { headers: auth(token) });
  const b = await r.json();
  const itens = (Array.isArray(b) ? b : b.data ?? []) as { id: number; descricao: string }[];
  for (const i of itens.filter((x) => x.descricao === descricao)) {
    await request.delete(`/api/v1/tabelas/${tipo}/${i.id}`, { headers: auth(token) });
  }
}

test.describe('Cadastro rápido nas listas (botão +)', () => {
  test('Financeiro: histórico padrão cadastrado na janela da taxa já fica escolhido', async ({ page, request }) => {
    const nome = `Histórico ${marca()}`;
    await loginPelaTela(page, 'financeiro');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/cadastros/taxas');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const taxa = page.getByRole('dialog', { name: /Nova Taxa/i });
    await expect(taxa).toBeVisible();

    await taxa.getByRole('button', { name: 'Cadastrar histórico padrão' }).click();
    const rapido = page.getByRole('dialog', { name: 'Cadastrar histórico padrão' });
    await expect(rapido).toBeVisible();
    // Sem descrição, avisa e não grava.
    await rapido.getByRole('button', { name: 'Gravar' }).click();
    await expect(rapido.getByText('Informe a descrição.')).toBeVisible();

    // Enter grava o item, sem gravar a taxa (que ainda está sem nome).
    await rapido.getByLabel('Descrição').fill(nome);
    await rapido.getByLabel('Descrição').press('Enter');
    await expect(rapido).toHaveCount(0);
    await expect(taxa).toBeVisible();
    await expect(taxa.getByLabel('Histórico Padrão', { exact: true })).toHaveValue(nome);

    await page.keyboard.press('Escape');
    await excluirItem(request, await tokenDaApi(request, 'financeiro'), 'historico-padrao', nome);
  });

  test('Administrativo: tipo de tarefa cadastrado na janela da tarefa já fica escolhido', async ({ page, request }) => {
    const nome = `Tipo ${marca()}`;
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/administrativo/controladoria/tarefas');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const tarefa = page.getByRole('dialog', { name: /Nova Tarefa/i });
    await expect(tarefa).toBeVisible();

    await tarefa.getByRole('button', { name: 'Cadastrar tipo de tarefa' }).click();
    const rapido = page.getByRole('dialog', { name: 'Cadastrar tipo de tarefa' });
    await rapido.getByLabel('Descrição').fill(nome);
    await rapido.getByRole('button', { name: 'Gravar' }).click();
    await expect(rapido).toHaveCount(0);
    await expect(tarefa.getByLabel('Tipo de Tarefa', { exact: true })).toHaveValue(nome);

    await page.keyboard.press('Escape');
    await excluirItem(request, await tokenDaApi(request, 'juridico'), 'tipos-tarefa', nome);
  });
});
