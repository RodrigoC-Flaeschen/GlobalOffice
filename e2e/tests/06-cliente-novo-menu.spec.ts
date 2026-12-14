import { test, expect, APIRequestContext } from '@playwright/test';
import { auth, marcarNaoSouRobo, RECAPTCHA_TOKEN_TESTE, tokenDaApi } from './helpers';

/**
 * Cliente cadastrado pela Qualidata: depois de configurar os módulos do contrato,
 * quem entra com o acesso do cliente precisa ver esses módulos no menu.
 *
 * Bug corrigido: gerentes sem perfil de acesso (e sem a marca "controller") ficavam
 * só com "Início" no menu, mesmo com módulos contratados.
 */

/** Gera um CNPJ válido e diferente a cada execução (o teste pode rodar várias vezes no mesmo banco). */
function cnpjAleatorio(): string {
  const base = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).concat([0, 0, 0, 1]);
  const dv = (nums: number[]) => {
    const pesos = nums.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = nums.reduce((acc, n, i) => acc + n * pesos[i], 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  const s = [...base, d1, d2].join('');
  return s.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

// Senha livre: curta e só com letras, para provar que a regra antiga (8+ com
// letras e números) não volta.
const SENHA_NOVA = 'abc';

async function preencherLogin(page: import('@playwright/test').Page, cnpj: string, login: string, senha: string) {
  await page.goto('/login');
  const form = page.locator('form', { has: page.getByPlaceholder('CNPJ da Empresa') });
  await form.getByPlaceholder('CNPJ da Empresa').fill(cnpj);
  await form.getByPlaceholder('Usuário').fill(login);
  await form.getByPlaceholder('Senha').fill(senha);
  await marcarNaoSouRobo(page);
  await form.locator('button[type="submit"]').click();
}

async function loginComo(page: import('@playwright/test').Page, cnpj: string, login: string, senha: string) {
  await preencherLogin(page, cnpj, login, senha);
  await expect(page).toHaveURL(/\/dashboard/);
}

async function tokenDoCliente(request: APIRequestContext, cnpj: string, login: string, senha: string) {
  const res = await request.post('/api/v1/auth/login', {
    data: { cnpj: cnpj.replace(/\D/g, ''), login, password: senha, recaptchaToken: RECAPTCHA_TOKEN_TESTE },
  });
  expect(res.status(), `login de ${login} no cliente novo`).toBe(200);
  const body = await res.json();
  return (body.data ?? body).accessToken as string;
}

test.describe('Cliente novo cadastrado pela Qualidata', () => {
  test.describe.configure({ mode: 'serial' });

  const cnpj = cnpjAleatorio();

  test.beforeAll(async ({ request }) => {
    const master = await tokenDaApi(request, 'master');
    const pessoa = await request.post('/api/v1/pessoas', {
      headers: auth(master),
      data: { tipo: 'pj', razaoSocial: `Cliente E2E ${cnpj}`, nome: `Cliente E2E ${cnpj}`, cnpj, tipoCliente: true },
    });
    expect(pessoa.status(), 'cadastro do cliente').toBe(201);
    const { id } = (await pessoa.json()).data;

    const contrato = await request.post(`/api/v1/pessoas/${id}/contrato`, {
      headers: auth(master),
      data: { statusContrato: 'ativo', modFinanceiro: true, modJuridico: true, modAdministrativo: false },
    });
    expect(contrato.ok(), 'configuração dos módulos do contrato').toBeTruthy();
  });

  test('gerente troca a senha inicial no primeiro acesso e vê os módulos contratados', async ({ page, request }) => {
    await preencherLogin(page, cnpj, 'gerente', '123456');
    await expect(page).toHaveURL(/\/trocar-senha/);

    // Enquanto não troca a senha, a API não libera nada além da própria troca.
    const provisorio = await tokenDoCliente(request, cnpj, 'gerente', '123456');
    const barrado = await request.get('/api/v1/financeiro/receitas', { headers: auth(provisorio) });
    expect(barrado.status(), 'senha inicial não abre os módulos').toBe(403);

    await expect(page.getByText('Escolha a senha que quiser, só não pode ser a senha inicial.')).toBeVisible();
    await expect(page.getByText(/8 caracteres/)).toHaveCount(0);

    // Repetir a senha inicial continua recusado.
    await page.getByLabel('Senha atual', { exact: true }).fill('123456');
    await page.getByLabel('Nova senha', { exact: true }).fill('123456');
    await page.getByLabel('Confirme a nova senha', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.getByText(/diferente da (senha inicial|atual)/)).toBeVisible();
    await expect(page).toHaveURL(/\/trocar-senha/);

    await page.getByLabel('Nova senha', { exact: true }).fill(SENHA_NOVA);
    await page.getByLabel('Confirme a nova senha', { exact: true }).fill(SENHA_NOVA);
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    const menu = page.locator('aside');
    await expect(menu.getByText('Financeiro', { exact: true }).first()).toBeVisible();
    await expect(menu.getByText('Jurídico', { exact: true }).first()).toBeVisible();
    await expect(menu.getByText('Administrativo', { exact: true })).toHaveCount(0);
  });

  test('outro gerente criado pelo cliente (sem perfil) também vê os módulos', async ({ page, request }) => {
    const gerente = await tokenDoCliente(request, cnpj, 'gerente', SENHA_NOVA);
    const novo = await request.post('/api/v1/users', {
      headers: auth(gerente),
      data: { nome: 'Gerente 2', login: 'gerente2', senha: 'Teste@123', tipo: 'gerente' },
    });
    expect(novo.status(), 'criação do segundo gerente').toBe(201);

    const token = await tokenDoCliente(request, cnpj, 'gerente2', 'Teste@123');
    const res = await request.get('/api/v1/financeiro/receitas', { headers: auth(token) });
    expect(res.status(), 'gerente sem perfil acessa módulo contratado').toBe(200);
    const bloqueado = await request.get('/api/v1/administrativo/tarefas', { headers: auth(token) });
    expect(bloqueado.status(), 'módulo não contratado continua bloqueado').toBe(403);

    await loginComo(page, cnpj, 'gerente2', 'Teste@123');
    const menu = page.locator('aside');
    await expect(menu.getByText('Financeiro', { exact: true }).first()).toBeVisible();
    await expect(menu.getByText('Jurídico', { exact: true }).first()).toBeVisible();
    await expect(menu.getByText('Administrativo', { exact: true })).toHaveCount(0);
  });
});
