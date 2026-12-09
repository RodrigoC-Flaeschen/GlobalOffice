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
  await form.locator('button[type="submit"]').click();
}

/** Faz login direto na API e devolve o token (para testes de regra de negócio). */
export async function tokenDaApi(request: APIRequestContext, cliente: ChaveCliente) {
  const c = CLIENTES[cliente];
  const res = await request.post('/api/v1/auth/login', {
    data: { cnpj: soDigitos(c.cnpj), login: c.login, password: SENHA },
  });
  expect(res.status(), `login de ${c.nome}`).toBe(200);
  const body = await res.json();
  return (body.data ?? body).accessToken as string;
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
