import { test, expect } from '@playwright/test';
import { CLIENTES, SENHA } from './dados-teste';
import { loginPelaTela } from './helpers';

test.describe('Login', () => {
  for (const cliente of ['master', 'completo', 'financeiro', 'juridico'] as const) {
    test(`usuário de "${cliente}" entra no sistema e cai no Início`, async ({ page }) => {
      await loginPelaTela(page, cliente);
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(page.getByText('Início').first()).toBeVisible();
    });
  }

  test('senha errada mostra mensagem e não entra', async ({ page }) => {
    await loginPelaTela(page, 'completo', 'senha-errada');
    // Mensagem única: não revela se o erro foi no CNPJ, no usuário ou na senha.
    await expect(page.getByText(/CNPJ, usuário ou senha inválidos/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('cliente suspenso não consegue entrar', async ({ page }) => {
    await loginPelaTela(page, 'suspenso');
    await expect(page.getByText(/suspenso ou inativo/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('"Não sou um robô" aparece logo acima do botão Entrar e é obrigatório', async ({ page }) => {
    await page.goto('/login');
    const robo = page.getByTestId('nao-sou-robo');
    const entrar = page.locator('button[type="submit"]');
    await expect(robo).toBeVisible();
    const caixa = (await robo.boundingBox())!;
    const botao = (await entrar.boundingBox())!;
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(botao.y);
    expect(botao.y - (caixa.y + caixa.height)).toBeLessThan(40);

    // Sem marcar a caixa, a tela não deixa entrar
    const c = CLIENTES.completo;
    await page.getByPlaceholder('CNPJ da Empresa').fill(c.cnpj);
    await page.getByPlaceholder('Usuário').fill(c.login);
    await page.getByPlaceholder('Senha').fill(SENHA);
    await entrar.click();
    await expect(page.getByText(/confirme que você não é um robô/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('API recusa login sem o "Não sou um robô"', async ({ request }) => {
    const c = CLIENTES.completo;
    const res = await request.post('/api/v1/auth/login', {
      data: { cnpj: c.cnpj.replace(/\D/g, ''), login: c.login, password: SENHA },
    });
    expect(res.status()).toBe(401);
    expect(JSON.stringify(await res.json())).toMatch(/não é um robô/i);
  });

  test('rota interna sem login volta para a tela de login', async ({ page }) => {
    await page.goto('/financeiro/receitas/consulta');
    await expect(page).toHaveURL(/\/login/);
  });
});
