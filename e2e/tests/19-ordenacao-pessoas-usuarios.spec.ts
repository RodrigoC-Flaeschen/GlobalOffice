import { test, expect, type Page, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Ordenação pelo título da coluna nas telas de Cadastro de Pessoas e de Usuários
 * (as duas tinham ficado de fora quando a ordenação entrou nas outras grids).
 * As listas vêm simuladas no navegador (page.route), sem mexer no banco.
 */
const ehListagem = (route: Route) => route.request().method() === 'GET';
const responderJson = (route: Route, corpo: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });

const PESSOAS = [
  { id: 11, nome: 'Bruno Pessoa', cidade: 'Curitiba', uf: 'PR', ativo: true },
  { id: 12, nome: 'Ana Pessoa', cidade: 'Belém', uf: 'PA', ativo: true },
  { id: 13, nome: 'Carla Pessoa', cidade: 'Aracaju', uf: 'SE', ativo: true },
];

const USUARIOS = [
  { id: 'u2', nome: 'Bruno Usuário', login: 'bruno', tipo: 'operador', isActive: true, isController: false },
  { id: 'u1', nome: 'Ana Usuária', login: 'ana', tipo: 'operador', isActive: true, isController: false },
  { id: 'u3', nome: 'Carla Usuária', login: 'carla', tipo: 'operador', isActive: true, isController: false },
];

const primeiraColuna = (page: Page) =>
  page.locator('tbody tr').evaluateAll((linhas) => linhas.map((l) => l.querySelectorAll('td')[0]?.textContent?.trim()));
// Na tela de Usuários a primeira coluna tem a inicial (foto) e o nome: lê só o nome.
const nomesDeUsuarios = (page: Page) =>
  page.locator('tbody tr').evaluateAll((linhas) => linhas.map((l) => l.querySelector('td p')?.textContent?.trim()));

test.describe('Ordenação em Pessoas e Usuários', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('Cadastro de Pessoas ordena pelo nome e pela cidade', async ({ page }) => {
    await page.route('**/api/v1/pessoas?*', (route) => (ehListagem(route) ? responderJson(route, PESSOAS) : route.continue()));
    await page.goto('/cadastros/pessoas');
    await expect(page.getByText('Carla Pessoa')).toBeVisible();

    const nome = page.getByRole('columnheader', { name: 'Nome / Razão Social' });
    await nome.getByRole('button').click();
    await expect(nome).toHaveAttribute('aria-sort', 'ascending');
    expect(await primeiraColuna(page)).toEqual(['Ana Pessoa', 'Bruno Pessoa', 'Carla Pessoa']);
    await expect(page).toHaveURL(/ordem=nome/);

    const cidade = page.getByRole('columnheader', { name: 'Cidade' });
    await cidade.getByRole('button').click();
    await expect(cidade).toHaveAttribute('aria-sort', 'ascending');
    expect(await primeiraColuna(page)).toEqual(['Carla Pessoa', 'Ana Pessoa', 'Bruno Pessoa']);
  });

  test('Usuários ordena pelo nome, do menor para o maior e depois ao contrário', async ({ page }) => {
    await page.route('**/api/v1/users?*', (route) =>
      ehListagem(route)
        ? responderJson(route, {
            success: true,
            data: { data: USUARIOS, pagination: { page: 1, limit: 15, total: 3, totalPages: 1 } },
          })
        : route.continue(),
    );
    await page.goto('/usuarios');
    await expect(page.getByText('Carla Usuária')).toBeVisible();

    const nome = page.getByRole('columnheader', { name: 'Nome' });
    await nome.getByRole('button').click();
    await expect(nome).toHaveAttribute('aria-sort', 'ascending');
    expect(await nomesDeUsuarios(page)).toEqual(['Ana Usuária', 'Bruno Usuário', 'Carla Usuária']);

    await nome.getByRole('button').click();
    await expect(nome).toHaveAttribute('aria-sort', 'descending');
    expect(await nomesDeUsuarios(page)).toEqual(['Carla Usuária', 'Bruno Usuário', 'Ana Usuária']);
  });
});
