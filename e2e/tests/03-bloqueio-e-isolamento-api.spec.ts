import { test, expect } from '@playwright/test';
import { auth, tokenDaApi } from './helpers';

/**
 * Regras de segurança verificadas direto na API (o mesmo caminho que a tela usa).
 */
test.describe('Módulos não contratados são bloqueados (403)', () => {
  const casos = [
    { cliente: 'financeiro', rota: '/api/v1/administrativo/tarefas', esperado: 403 },
    { cliente: 'financeiro', rota: '/api/v1/financeiro/receitas', esperado: 200 },
    { cliente: 'juridico', rota: '/api/v1/financeiro/receitas', esperado: 403 },
    { cliente: 'juridico', rota: '/api/v1/administrativo/tarefas', esperado: 200 },
    { cliente: 'completo', rota: '/api/v1/financeiro/receitas', esperado: 200 },
    { cliente: 'completo', rota: '/api/v1/administrativo/tarefas', esperado: 200 },
  ] as const;

  for (const c of casos) {
    test(`${c.cliente} → GET ${c.rota} = ${c.esperado}`, async ({ request }) => {
      const token = await tokenDaApi(request, c.cliente);
      const res = await request.get(c.rota, { headers: auth(token) });
      expect(res.status()).toBe(c.esperado);
    });
  }
});

test.describe('Cada cliente só vê os próprios dados', () => {
  test('receitas do Demo Financeiro não aparecem para o Demo Completo e vice-versa', async ({ request }) => {
    const tCompleto = await tokenDaApi(request, 'completo');
    const tFinanceiro = await tokenDaApi(request, 'financeiro');

    const lista = async (token: string) => {
      const res = await request.get('/api/v1/financeiro/receitas', { headers: auth(token) });
      expect(res.status()).toBe(200);
      const body = await res.json();
      const data = body.data ?? body;
      return (Array.isArray(data) ? data : data.items ?? data.data ?? []) as Array<{ id: number }>;
    };

    const idsCompleto = new Set((await lista(tCompleto)).map((r) => r.id));
    const idsFinanceiro = (await lista(tFinanceiro)).map((r) => r.id);
    expect(idsCompleto.size).toBeGreaterThan(0);
    expect(idsFinanceiro.length).toBeGreaterThan(0);
    for (const id of idsFinanceiro) expect(idsCompleto.has(id)).toBe(false);
  });

  test('cliente não abre receita de outro cliente pelo id (404)', async ({ request }) => {
    const tCompleto = await tokenDaApi(request, 'completo');
    const tFinanceiro = await tokenDaApi(request, 'financeiro');
    const res = await request.get('/api/v1/financeiro/receitas', { headers: auth(tFinanceiro) });
    const body = await res.json();
    const data = body.data ?? body;
    const itens = (Array.isArray(data) ? data : data.items ?? data.data ?? []) as Array<{ id: number }>;
    const idAlheio = itens[0].id;
    const r = await request.get(`/api/v1/financeiro/receitas/${idAlheio}`, { headers: auth(tCompleto) });
    expect([403, 404]).toContain(r.status());
  });
});
