import { test, expect, APIRequestContext } from '@playwright/test';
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
  // Cada cliente tem o próprio banco, então o número interno (id) de uma receita pode se
  // repetir entre clientes. Por isso a comparação é pelo documento, que é único por teste.
  type Receita = { id: number; numeroDocumento?: string };
  const listar = async (request: APIRequestContext, token: string) => {
    const res = await request.get('/api/v1/financeiro/receitas', { headers: auth(token) });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const data = body.data ?? body;
    return (Array.isArray(data) ? data : data.items ?? data.data ?? []) as Receita[];
  };
  const criarReceita = async (request: APIRequestContext, token: string, documento: string) => {
    const res = await request.post('/api/v1/financeiro/receitas', {
      headers: auth(token),
      data: { data: '2026-01-10', numeroDocumento: documento, totalLiquido: 123.45, status: 'aberto' },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    return (body.data ?? body) as Receita;
  };

  test('receita de um cliente não aparece na lista do outro', async ({ request }) => {
    const tCompleto = await tokenDaApi(request, 'completo');
    const tFinanceiro = await tokenDaApi(request, 'financeiro');
    const documento = `ISOL-${Date.now()}`;
    await criarReceita(request, tFinanceiro, documento);

    expect((await listar(request, tFinanceiro)).some((r) => r.numeroDocumento === documento)).toBe(true);
    expect((await listar(request, tCompleto)).some((r) => r.numeroDocumento === documento)).toBe(false);
  });

  test('cliente não abre receita de outro cliente pelo id', async ({ request }) => {
    const tCompleto = await tokenDaApi(request, 'completo');
    const tFinanceiro = await tokenDaApi(request, 'financeiro');
    const documento = `ISOL-ID-${Date.now()}`;
    const alheia = await criarReceita(request, tFinanceiro, documento);

    const r = await request.get(`/api/v1/financeiro/receitas/${alheia.id}`, { headers: auth(tCompleto) });
    if (r.status() === 200) {
      // Mesmo id no banco do outro cliente: tem que ser outra receita, nunca a alheia.
      const body = await r.json();
      expect((body.data ?? body).numeroDocumento).not.toBe(documento);
    } else {
      expect([403, 404]).toContain(r.status());
    }
  });
});
