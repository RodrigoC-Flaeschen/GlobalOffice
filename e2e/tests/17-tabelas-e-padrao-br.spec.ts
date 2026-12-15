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

  test('Lançamento de Despesas também ordena pela coluna "Valor Total"', async ({ page }) => {
    await page.route('**/api/v1/financeiro/despesas**', (route) =>
      ehListagem(route) && new URL(route.request().url()).pathname.endsWith('/despesas')
        ? responderJson(route, [
            { id: 1, dataCompra: '2026-11-01', fornecedor: 'Papelaria', totalCompra: 300, status: 'aberto' },
            { id: 2, dataCompra: '2026-11-02', fornecedor: 'Aluguel', totalCompra: 4000, status: 'aberto' },
            { id: 3, dataCompra: '2026-11-03', fornecedor: 'Café', totalCompra: 45, status: 'quitado' },
          ])
        : route.continue(),
    );
    await page.goto('/financeiro/despesas/lancamento');
    await expect(page.getByText('Aluguel')).toBeVisible();
    const valor = page.getByRole('columnheader', { name: 'Valor Total' });
    await valor.getByRole('button').click();
    await valor.getByRole('button').click();
    await expect(valor).toHaveAttribute('aria-sort', 'descending');
    const fornecedores = await page
      .locator('tbody tr')
      .evaluateAll((linhas) => linhas.map((l) => l.textContent ?? ''));
    expect(fornecedores.findIndex((t) => t.includes('Aluguel'))).toBeLessThan(fornecedores.findIndex((t) => t.includes('Café')));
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

  test('Empresas: quando o servidor recusa o CNPJ repetido, o aviso aparece no campo e a janela continua aberta', async ({ page }) => {
    // A lista na tela está vazia (o outro cadastro não aparece para o usuário),
    // então só o servidor sabe que o CNPJ já é de outra empresa.
    let gravacoes = 0;
    await page.route('**/api/v1/empresas', (route) => {
      if (ehListagem(route)) return responderJson(route, []);
      gravacoes += 1;
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({ statusCode: 409, message: 'Este CNPJ já está cadastrado para a empresa Beta Consultoria Ltda.' }),
      });
    });
    await page.goto('/cadastros/empresas');
    await page.getByRole('button', { name: 'Nova', exact: true }).click();
    const janela = page.getByRole('dialog');
    await janela.getByLabel('Razão Social').fill('Gama Advogados Ltda');
    const cnpj = janela.getByLabel('CNPJ', { exact: true });
    await cnpj.fill('11.444.777/0001-61');
    await janela.getByRole('button', { name: 'Gravar' }).click();

    await expect(janela.getByText('Este CNPJ já está cadastrado para a empresa Beta Consultoria Ltda.')).toBeVisible();
    await expect(cnpj).toHaveAttribute('aria-invalid', 'true');
    await expect(janela).toBeVisible();
    expect(gravacoes).toBe(1);
  });
});
