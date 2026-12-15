import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa C da revisão de design: estados da tela.
 * Carregando (esqueleto), falha ao carregar ("Tentar de novo"), lista vazia com ação,
 * erro de preenchimento junto ao campo e confirmação travada enquanto grava.
 *
 * As falhas e demoras do servidor são simuladas no navegador (page.route), sem mexer no banco.
 */
const LISTA_TAXAS = '**/api/v1/cadastros/taxas';
const ehListagem = (route: Route) => route.request().method() === 'GET';
const responderJson = (route: Route, corpo: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });

test.describe('Estados da tela', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('lista que não carrega mostra "Tentar de novo" e recarrega ao clicar', async ({ page }) => {
    let falhar = true;
    await page.route(LISTA_TAXAS, (route) => {
      if (!ehListagem(route)) return route.continue();
      if (falhar) return route.fulfill({ status: 500, body: '{}' });
      return responderJson(route, [{ id: 1, codigo: 'TX1', descricao: 'Taxa que voltou', valor: 5 }]);
    });

    await page.goto('/cadastros/taxas');
    const aviso = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar' });
    await expect(aviso).toBeVisible();
    // Não pode parecer que "não tem dados".
    await expect(page.getByText('Nenhuma taxa cadastrada')).toHaveCount(0);

    falhar = false;
    await aviso.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.getByText('Taxa que voltou')).toBeVisible();
    await expect(aviso).toHaveCount(0);
  });

  test('enquanto carrega aparece o esqueleto da tabela, e não o círculo girando', async ({ page }) => {
    let liberar: () => void = () => {};
    const espera = new Promise<void>((r) => { liberar = r; });
    await page.route(LISTA_TAXAS, async (route) => {
      if (!ehListagem(route)) return route.continue();
      await espera;
      return responderJson(route, []).catch(() => {});
    });

    await page.goto('/cadastros/taxas');
    await expect(page.locator('[data-esqueleto]')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Carregando' })).toHaveCount(1);
    liberar();
    await expect(page.locator('[data-esqueleto]')).toHaveCount(0);
  });

  test('lista vazia oferece "Cadastrar …" e a busca sem resultado oferece "Limpar busca"', async ({ page }) => {
    await page.route(LISTA_TAXAS, (route) => (ehListagem(route) ? responderJson(route, []) : route.continue()));
    await page.goto('/cadastros/taxas');
    await page.getByRole('button', { name: 'Cadastrar taxa' }).click();
    await expect(page.getByRole('dialog', { name: /Nova Taxa/i })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.unroute(LISTA_TAXAS);
    await page.goto('/financeiro/receitas/lancamento');
    await page.waitForLoadState('networkidle');
    // A busca da própria lista (não a busca rápida do topo).
    const busca = page.getByPlaceholder('Buscar por cliente ou documento...');
    await busca.fill('zzz-nada-com-este-nome');
    await expect(page.getByText('Nenhum resultado para "zzz-nada-com-este-nome"')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar busca' }).click();
    await expect(busca).toHaveValue('');
  });

  test('campo obrigatório vazio: erro aparece no próprio campo, com o cursor nele', async ({ page }) => {
    await page.goto('/cadastros/produtos');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const janela = page.getByRole('dialog');
    await janela.getByRole('button', { name: /^(Gravar|Salvar)/ }).click();

    const descricao = janela.getByPlaceholder('Descrição do produto');
    await expect(descricao).toHaveAttribute('aria-invalid', 'true');
    await expect(descricao).toBeFocused();
    const mensagem = janela.locator('#erro-campo-descricao');
    await expect(mensagem).toHaveText(/Descrição é obrigatória/);
    // O leitor de tela lê a mensagem junto com o campo.
    await expect(descricao).toHaveAttribute('aria-describedby', 'erro-campo-descricao');

    // Ao digitar, o erro some.
    await descricao.fill('Produto de teste');
    await expect(mensagem).toHaveCount(0);
    await expect(descricao).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('Cadastro de Pessoas: salvar sem nome marca o campo Nome', async ({ page }) => {
    await page.goto('/cadastros/pessoas');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const janela = page.getByRole('dialog');
    const pedidos: string[] = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/v1/pessoas')) pedidos.push(r.url()); });

    await janela.getByRole('button', { name: /^(Gravar|Salvar)/ }).last().click();
    const nome = janela.getByPlaceholder('Nome completo');
    await expect(nome).toBeFocused();
    await expect(janela.getByText('Informe o nome.')).toBeVisible();
    expect(pedidos).toHaveLength(0);
  });

  test('confirmação de exclusão fica travada mostrando "Excluindo…" até o servidor responder', async ({ page }) => {
    await page.route(LISTA_TAXAS, (route) =>
      ehListagem(route) ? responderJson(route, [{ id: 901, codigo: 'TX9', descricao: 'Taxa de exemplo', valor: 10 }]) : route.continue(),
    );
    let liberar: () => void = () => {};
    const espera = new Promise<void>((r) => { liberar = r; });
    let exclusoes = 0;
    await page.route('**/api/v1/cadastros/taxas/901', async (route) => {
      if (route.request().method() !== 'DELETE') return route.continue();
      exclusoes++;
      await espera;
      return route.fulfill({ status: 200, body: '{}' });
    });

    await page.goto('/cadastros/taxas');
    await page.locator('tr', { hasText: 'Taxa de exemplo' }).getByTitle('Excluir').click();
    const confirmacao = page.getByRole('dialog', { name: 'Confirmar exclusão' });
    await confirmacao.getByRole('button', { name: 'Excluir' }).click();

    const andamento = confirmacao.getByRole('button', { name: /Excluindo/ });
    await expect(andamento).toBeDisabled();
    await expect(confirmacao.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    // Esc também não fecha no meio da gravação.
    await page.keyboard.press('Escape');
    await expect(confirmacao).toBeVisible();
    await andamento.click({ force: true });
    await expect.poll(() => exclusoes).toBe(1);

    liberar();
    await expect(confirmacao).toHaveCount(0);
  });
});
