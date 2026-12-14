import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/** Gera um CPF válido (com dígitos verificadores certos), diferente a cada execução. */
function cpfValido(): string {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (base: number[]) => {
    const soma = base.reduce((s, d, i) => s + d * (base.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n));
  n.push(dv(n));
  return n.join('');
}

const comMascara = (cpf: string) => cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');

test.describe('CPF repetido no cadastro de pessoas', () => {
  test('a API recusa o mesmo CPF duas vezes no mesmo cliente (com ou sem máscara)', async ({ request }) => {
    const token = await tokenDaApi(request, 'completo');
    const cpf = cpfValido();
    const primeira = await request.post('/api/v1/pessoas', {
      headers: auth(token),
      data: { tipo: 'pf', nome: 'CPF E2E Primeira', cpf },
    });
    expect(primeira.status()).toBe(201);
    const segunda = await request.post('/api/v1/pessoas', {
      headers: auth(token),
      data: { tipo: 'pf', nome: 'CPF E2E Segunda', cpf: comMascara(cpf) },
    });
    expect(segunda.status()).toBe(409);
    expect(JSON.stringify(await segunda.json())).toContain('CPF E2E Primeira');
  });

  test('a tela avisa ao sair do campo CPF e não grava o repetido', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'completo');
    const cpf = cpfValido();
    const criada = await request.post('/api/v1/pessoas', {
      headers: auth(token),
      data: { tipo: 'pf', nome: 'Dono do CPF E2E', cpf },
    });
    expect(criada.status()).toBe(201);

    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/cadastros/pessoas');
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    await expect(page.getByText('Nova Pessoa')).toBeVisible();

    const campo = page.getByPlaceholder('000.000.000-00');
    await campo.fill(cpf);
    await campo.blur();
    await expect(page.getByText('CPF já cadastrado')).toBeVisible();
    await expect(page.getByText(/Este CPF já está cadastrado para "Dono do CPF E2E"/)).toBeVisible();
  });
});
