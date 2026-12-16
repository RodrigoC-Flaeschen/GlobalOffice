import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 9: gráficos judiciais e o painel da tela inicial.
 * Cria pela API um tipo de ação (marca única) e três processos com ele, mostra o gráfico
 * por UF e por ano filtrado por essa ação, confere a tabela e o filtro de inativos, e o
 * painel "Totalizações da base de processos" na tela inicial. Apaga tudo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `GR${Date.now().toString(36).slice(-6)}`;

test.describe('Jurídico: gráficos judiciais', () => {
  test('gráfico por UF e por ano, tabela, filtro e painel da tela inicial', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const acao = await criar('/api/v1/tabelas/tipos-acao', { descricao: `Cobrança ${marca}` });
    const processos = [
      await criar('/api/v1/juridico/processos', { pasta: `${pasta}-1`, tipo: 'judicial', acaoId: acao.id, uf: 'GO', dataAjuizamento: '2024-05-10' }),
      await criar('/api/v1/juridico/processos', { pasta: `${pasta}-2`, tipo: 'judicial', acaoId: acao.id, uf: 'GO', dataAjuizamento: '2025-02-03' }),
      await criar('/api/v1/juridico/processos', { pasta: `${pasta}-3`, tipo: 'judicial', acaoId: acao.id, uf: 'TO', dataAjuizamento: '2025-09-20' }),
    ];

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Painel da tela inicial.
    await expect(page.getByRole('heading', { name: 'Totalizações da base de processos' })).toBeVisible();
    await expect(page.getByRole('figure', { name: 'Processos por tipo de ação' })).toBeVisible();

    await page.goto(`/juridico/graficos?acaoId=${acao.id}&agrupar=uf`);
    await expect(page.getByRole('heading', { name: 'Gráficos Judiciais' })).toBeVisible();
    await expect(page.getByText('3 processos no filtro')).toBeVisible();
    const grafico = page.getByRole('figure', { name: 'Quantidade de processos por UF de origem' });
    await expect(grafico.getByLabel('GO: 2 (66,7%)')).toBeVisible();
    await expect(grafico.getByLabel('TO: 1 (33,3%)')).toBeVisible();

    // A mesma informação em tabela.
    await grafico.getByRole('button', { name: 'Ver tabela' }).click();
    await expect(grafico.getByRole('row', { name: /GO\s+2\s+66,7%/ })).toBeVisible();
    await expect(grafico.getByRole('row', { name: /Total\s+3/ })).toBeVisible();

    // Por ano de ajuizamento, em ordem cronológica.
    await page.getByLabel('Por ano de ajuizamento').click();
    await expect(page).toHaveURL(/agrupar=ano/);
    const anos = page.getByRole('figure', { name: 'Número de processos por ano de ajuizamento' });
    await expect(anos.getByLabel('2024: 1 (33,3%)')).toBeVisible();
    await expect(anos.getByLabel('2025: 2 (66,7%)')).toBeVisible();

    // Nenhum desses processos está encerrado.
    await page.getByLabel('Inativos').click();
    await expect(page.getByText('Nenhum processo para mostrar.')).toBeVisible();
    await page.getByRole('button', { name: 'Apagar filtros' }).click();
    await expect(page.getByText('Nenhum processo para mostrar.')).toHaveCount(0);

    // Limpeza.
    for (const p of processos) await request.delete(`/api/v1/juridico/processos/${p.id}`, h);
    await request.delete(`/api/v1/tabelas/tipos-acao/${acao.id}`, h);
  });
});
