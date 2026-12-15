import { test, expect, type Page, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa E da revisão de design: tabelas e padrão brasileiro.
 * - Clicar no título da coluna ordena (crescente, depois decrescente).
 * - Busca, ordem e página ficam no endereço: ao sair e voltar, a lista está igual.
 * - Valores alinhados à direita.
 * - CPF/CNPJ com dígito conferido e aviso de CNPJ já cadastrado, dizendo quem usa.
 *
 * As listas vêm simuladas no navegador (page.route), sem mexer no banco.
 */
const ehListagem = (route: Route) => route.request().method() === 'GET';
const responderJson = (route: Route, corpo: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });

const TAXAS = [
  { id: 1, codigo: 'TX1', descricao: 'Taxa média', valor: 50, moeda: 'BRL' },
  { id: 2, codigo: 'TX2', descricao: 'Taxa barata', valor: 5, moeda: 'BRL' },
  { id: 3, codigo: 'TX3', descricao: 'Taxa cara', valor: 900, moeda: 'BRL' },
];

async function simularTaxas(page: Page) {
  await page.route('**/api/v1/cadastros/taxas', (route) => (ehListagem(route) ? responderJson(route, TAXAS) : route.continue()));
}

const descricoesNaOrdem = (page: Page) =>
  page.locator('tbody tr').evaluateAll((linhas) => linhas.map((l) => l.querySelectorAll('td')[1]?.textContent?.trim()));

test.describe('Tabelas e padrão brasileiro', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('clicar no título "Valor" ordena do menor para o maior e depois ao contrário', async ({ page }) => {
    await simularTaxas(page);
    await page.goto('/cadastros/taxas');
    await expect(page.getByText('Taxa cara')).toBeVisible();

    const valor = page.getByRole('columnheader', { name: 'Valor' });
    await valor.getByRole('button').click();
    await expect(valor).toHaveAttribute('aria-sort', 'ascending');
    expect(await descricoesNaOrdem(page)).toEqual(['Taxa barata', 'Taxa média', 'Taxa cara']);
    await expect(page).toHaveURL(/ordem=valor/);

    await valor.getByRole('button').click();
    await expect(valor).toHaveAttribute('aria-sort', 'descending');
    expect(await descricoesNaOrdem(page)).toEqual(['Taxa cara', 'Taxa média', 'Taxa barata']);

    // Valor alinhado à direita, para comparar números.
    const alinhamento = await page.locator('tbody tr').first().locator('td').nth(2).evaluate((td) => getComputedStyle(td).textAlign);
    expect(alinhamento).toBe('right');
  });

  test('a busca e a ordem continuam iguais ao sair da tela e voltar', async ({ page }) => {
    await simularTaxas(page);
    await page.goto('/cadastros/taxas');
    await page.getByPlaceholder('Pesquisar por código ou descrição...').fill('cara');
    await page.getByRole('columnheader', { name: 'Descrição' }).getByRole('button').click();
    await expect(page).toHaveURL(/busca=cara/);

    await page.goto('/dashboard');
    await page.goBack();

    await expect(page.getByPlaceholder('Pesquisar por código ou descrição...')).toHaveValue('cara');
    await expect(page.getByRole('columnheader', { name: 'Descrição' })).toHaveAttribute('aria-sort', 'ascending');
    await expect(page.getByText('Taxa cara')).toBeVisible();
    await expect(page.getByText('Taxa barata')).toHaveCount(0);
  });

  test('Empresas: CNPJ inválido e CNPJ de outra empresa aparecem embaixo do campo', async ({ page }) => {
    await page.route('**/api/v1/empresas', (route) =>
      ehListagem(route)
        ? responderJson(route, [{ id: 9, razaoSocial: 'Alfa Advogados Ltda', cnpj: '11.222.333/0001-81', principal: true }])
        : route.continue(),
    );
    await page.goto('/cadastros/empresas');
    await page.getByRole('button', { name: 'Nova', exact: true }).click();
    const janela = page.getByRole('dialog');
    const cnpj = janela.getByLabel('CNPJ', { exact: true });

    await cnpj.fill('11.222.333/0001-00');
    await cnpj.blur();
    await expect(janela.getByRole('alert').filter({ hasText: 'CNPJ inválido' })).toBeVisible();
    await expect(cnpj).toHaveAttribute('aria-invalid', 'true');

    await cnpj.fill('11.222.333/0001-81');
    await cnpj.blur();
    await expect(janela.getByText('Este CNPJ já está cadastrado para a empresa Alfa Advogados Ltda.')).toBeVisible();
  });
});
