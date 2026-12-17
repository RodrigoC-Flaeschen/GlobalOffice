import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 1: cadastro e consulta de foros e pasta automática.
 * Usa o cliente que contratou o Jurídico; os dados criados levam uma marca única e são
 * excluídos no fim de cada teste.
 */
const marca = () => `E2E ${Date.now().toString(36)}`;

test.describe('Jurídico: foros e pasta automática', () => {
  test('cliente sem Jurídico não acessa a API de foros', async ({ request }) => {
    const token = await tokenDaApi(request, 'financeiro');
    const res = await request.get('/api/v1/juridico/foros', { headers: auth(token) });
    expect(res.status()).toBe(403);
  });

  test('cadastra, encontra, filtra e exclui um foro', async ({ page }) => {
    const nome = `Vara Cível ${marca()}`;
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/juridico/foros/cadastro');
    await expect(page.getByRole('heading', { name: 'Cadastro de Foros' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo' }).first().click();

    const janela = page.getByRole('dialog');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Informe a descrição do foro.')).toBeVisible();

    await janela.getByLabel('Descrição').fill(nome);
    await janela.getByLabel('Grupo').selectOption('comum');
    await janela.getByLabel('Instância').selectOption('1');
    await janela.getByLabel('Comarca').fill('Campinas');
    await janela.getByLabel('UF').selectOption('SP');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela).toHaveCount(0);
    await expect(page.getByText('Foro cadastrado.')).toBeVisible();

    // Consulta: sem Novo, com Apagar filtro fixo ao lado de Imprimir; busca + filtro de UF.
    await page.goto(`/juridico/foros/consulta?busca=${encodeURIComponent(nome)}`);
    await expect(page.getByRole('button', { name: 'Novo' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Apagar filtro' })).toBeVisible();
    await expect(page.getByLabel('Relatório').locator('option[value="sem-api"]')).toHaveCount(0);
    const linha = page.locator('tbody tr', { hasText: nome });
    await expect(linha).toContainText('1º grau');
    await expect(linha).toContainText('Justiça Comum');
    await page.getByLabel('UF', { exact: true }).selectOption('RJ');
    await expect(linha).toHaveCount(0);
    await expect(page.getByText(/Nenhum resultado para/)).toBeVisible();
    await page.getByLabel('UF', { exact: true }).selectOption('SP');

    // Alterar: a janela não tem mais a aba de integração com robôs.
    await linha.getByRole('button', { name: `Editar ${nome}` }).click();
    await expect(page.getByRole('tab', { name: 'Integração com robôs' })).toHaveCount(0);
    await page.getByRole('dialog').getByLabel('Região').fill('Interior');
    await page.getByRole('dialog').getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Foro alterado.')).toBeVisible();
    await expect(linha).toContainText('Interior');

    // Ordenar pela coluna: o título mostra o sentido e a ordem vai para o endereço.
    await page.getByRole('button', { name: 'UF' }).click();
    await expect(page).toHaveURL(/ordem=uf/);
    await expect(page.locator('th', { hasText: 'UF' })).toHaveAttribute('aria-sort', 'ascending');
    await page.getByRole('button', { name: 'UF' }).click();
    await expect(page.locator('th', { hasText: 'UF' })).toHaveAttribute('aria-sort', 'descending');
    await linha.getByRole('button', { name: `Excluir ${nome}` }).click();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.getByText('Foro excluído.')).toBeVisible();
    await expect(linha).toHaveCount(0);
  });

  test('pasta automática mostra a próxima pasta e só tem uma regra padrão', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const detalhe = marca();
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/pasta-automatica');
    await expect(page.getByRole('heading', { name: 'Pasta Automática' })).toBeVisible();

    await page.getByRole('button', { name: 'Novo' }).first().click();
    const janela = page.getByRole('dialog');
    await janela.getByLabel('Prefixo').fill('PJ-');
    await janela.getByLabel('Contador').fill('3141');
    await janela.getByLabel('Tamanho').fill('6');
    await janela.getByLabel('Detalhamento').fill(detalhe);
    await janela.getByLabel(/Regra padrão/).check();
    await expect(janela.getByText('PJ-003142')).toBeVisible();
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Regra cadastrada.')).toBeVisible();
    await expect(page.getByText('Próxima pasta dos novos processos:')).toContainText('PJ-003142');

    const previa = await request.get('/api/v1/juridico/pastas-automaticas/previa', { headers: auth(token) });
    expect((await previa.json()).data.pasta).toBe('PJ-003142');

    const regras = (await (await request.get('/api/v1/juridico/pastas-automaticas', { headers: auth(token) })).json())
      .data as { id: number; padrao: boolean; detalhamento: string }[];
    expect(regras.filter((r) => r.padrao)).toHaveLength(1);
    for (const r of regras.filter((x) => x.detalhamento === detalhe)) {
      await request.delete(`/api/v1/juridico/pastas-automaticas/${r.id}`, { headers: auth(token) });
    }
  });
});
