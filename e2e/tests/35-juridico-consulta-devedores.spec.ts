import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico › Cobranças/Execuções: Consulta devedores (relatórios de cobrança).
 * Cria pela API dois devedores no Acre (UF usada só aqui): um sem processo, com parcela
 * de 2019 (prescrita) e acordo extrajudicial; outro ajuizado. Confere os cinco relatórios
 * pela tela, filtrando pela UF, e apaga tudo no fim.
 */
const marca = `CD${Date.now().toString(36)}`;
// Data de hoje no fuso do navegador dos testes (Brasília), não no do servidor do CI (UTC).
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

test.describe('Jurídico: consulta devedores', () => {
  test('prescrições, totalizações, ajuizamentos, acordos e extrato por UF', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const BASE = '/api/v1/juridico/cobrancas/devedores';
    // O Acre é só deste teste: apaga o que sobrou de uma execução interrompida.
    const apagar = async (d: { id: number; pessoaId: number; processoId: number | null }) => {
      const acordos = await (await request.get(`/api/v1/juridico/acordos?devedorId=${d.pessoaId}`, h)).json();
      for (const a of acordos.data.data as { id: number }[]) await request.delete(`/api/v1/juridico/acordos/${a.id}`, h);
      await request.delete(`${BASE}/${d.id}`, h);
      if (d.processoId) await request.delete(`/api/v1/juridico/processos/${d.processoId}`, h);
      await request.delete(`/api/v1/pessoas/${d.pessoaId}`, h);
    };
    const sobras = await (await request.get(`${BASE}?uf=AC&limit=100`, h)).json();
    for (const d of sobras.data.data) await apagar(d);
    const antigo = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Antigo ${marca}` });
    const ajuizado = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Ajuizado ${marca}` });
    const d1 = await criar(BASE, { pessoaId: antigo.id, uf: 'AC' });
    const d2 = await criar(BASE, { pessoaId: ajuizado.id, uf: 'AC' });
    await criar(`${BASE}/${d1.id}/dividas`, { vencimento: '2019-03-10', valor: 120 });
    await criar(`${BASE}/${d1.id}/dividas`, { vencimento: '2025-03-10', valor: 80 });
    await criar(`${BASE}/${d2.id}/dividas`, { vencimento: '2025-06-10', valor: 500 });
    const r = await request.post(`${BASE}/${d2.id}/ajuizamento`, { ...h, data: { numero: `0001-${marca}`, dataAjuizamento: hoje() } });
    expect(r.ok(), await r.text()).toBeTruthy();
    await criar('/api/v1/juridico/acordos', { devedorId: antigo.id, dataRegistro: hoje(), valorInicial: 200 });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/cobrancas/consulta');
    await expect(page.getByRole('heading', { name: 'Consulta Devedores' })).toBeVisible();
    await page.getByLabel('UF', { exact: true }).selectOption('AC');

    // Prescrições: só o devedor sem processo, com a parcela de 2019.
    let tabela = page.getByRole('table', { name: 'Prescrições' });
    await expect(tabela.locator('tbody tr')).toHaveCount(1);
    await expect(tabela).toContainText(`Antigo ${marca}`);
    await expect(tabela).toContainText('10/03/2019');
    await expect(page.getByText(/1 devedor com parcelas prescritas, total de R\$\s120,00/)).toBeVisible();
    // Valor de corte acima da dívida: nada para mostrar.
    await page.getByLabel('Valor de corte').fill('30000');
    await page.getByLabel('Valor de corte').blur();
    await expect(page.getByText('Nenhum resultado para os filtros escolhidos')).toBeVisible();
    await page.getByLabel('Valor de corte').fill('');
    await page.getByLabel('Valor de corte').blur();

    // Totalizações por UF.
    await page.getByLabel('Totalizações de devedores').click();
    tabela = page.getByRole('table', { name: 'Totalizações de devedores' });
    const ac = tabela.locator('tbody tr', { hasText: 'AC' });
    await expect(ac).toContainText('R$ 700,00');
    await expect(ac.locator('td').nth(1)).toHaveText('2');
    await expect(ac.locator('td').nth(2)).toHaveText('1');

    // Produção de ajuizamentos e resumo por mês.
    await page.getByLabel('Produção de ajuizamentos').click();
    tabela = page.getByRole('table', { name: 'Produção de ajuizamentos' });
    await expect(tabela.locator('tbody tr')).toHaveCount(1);
    await expect(tabela).toContainText(`Ajuizado ${marca}`);
    await expect(page.getByRole('table', { name: 'Resumo por mês' })).toContainText('R$ 500,00');

    // Produção de acordos: o extrajudicial é à vista; filtrar parcelado esvazia.
    await page.getByLabel('Produção de acordos').click();
    tabela = page.getByRole('table', { name: 'Produção de acordos' });
    await expect(tabela.locator('tbody tr', { hasText: `Antigo ${marca}` })).toContainText('À vista');
    await page.getByLabel('Parcelado').click();
    await expect(page.getByText('Nenhum resultado para os filtros escolhidos')).toBeVisible();
    await page.getByLabel('Todos', { exact: true }).click();

    // Extrato de acordos por UF.
    await page.getByLabel('Extrato de acordos por UF').click();
    tabela = page.getByRole('table', { name: 'Extrato de acordos por UF' });
    await expect(tabela.locator('tbody tr', { hasText: 'AC' }).locator('td').nth(2)).toHaveText('1');

    // Limpeza.
    const fim = await (await request.get(`${BASE}?uf=AC&limit=100`, h)).json();
    for (const d of fim.data.data) await apagar(d);
  });
});
