import { APIRequestContext, Page, expect } from '@playwright/test';
import { CLIENTES, ChaveCliente, SENHA } from './dados-teste';

const soDigitos = (s: string) => s.replace(/\D/g, '');

/** Faz login pela tela, como um usuário faria. */
export async function loginPelaTela(page: Page, cliente: ChaveCliente, senha = SENHA) {
  const c = CLIENTES[cliente];
  await page.goto('/login');
  const form = page.locator('form', { has: page.getByPlaceholder('CNPJ da Empresa') });
  await form.getByPlaceholder('CNPJ da Empresa').fill(c.cnpj);
  await form.getByPlaceholder('Usuário').fill(c.login);
  await form.getByPlaceholder('Senha').fill(senha);
  await marcarNaoSouRobo(page);
  await form.locator('button[type="submit"]').click();
}

/**
 * Marca a caixa "Não sou um robô" (reCAPTCHA), se ela estiver na tela.
 * Na homologação é a chave de teste do Google: aprova na hora, sem desafio.
 */
export async function marcarNaoSouRobo(page: Page) {
  const widget = page.getByTestId('nao-sou-robo');
  if ((await widget.count()) === 0) return;
  const caixa = page
    .frameLocator('iframe[src*="recaptcha/api2/anchor"]')
    .locator('#recaptcha-anchor');
  await caixa.click();
  await expect(caixa).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 });
}

/** Token qualquer: a chave secreta de TESTE do Google aprova qualquer valor. */
export const RECAPTCHA_TOKEN_TESTE = 'e2e-homologacao';

/** Faz login direto na API e devolve o token (para testes de regra de negócio). */
export async function tokenDaApi(request: APIRequestContext, cliente: ChaveCliente) {
  const c = CLIENTES[cliente];
  const res = await request.post('/api/v1/auth/login', {
    data: { cnpj: soDigitos(c.cnpj), login: c.login, password: SENHA, recaptchaToken: RECAPTCHA_TOKEN_TESTE },
  });
  expect(res.status(), `login de ${c.nome}`).toBe(200);
  const body = await res.json();
  return (body.data ?? body).accessToken as string;
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
