import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico › Cobranças/Execuções: Gerar petição.
 * Cria pela API um modelo no Editor de Documentos e um devedor com parcelas. Pela tela:
 * abre o Gerar petição a partir do Cadastro de devedores, gera o documento, assina no
 * quadro e salva em Documentos Registrados. Apaga tudo no fim.
 */
const marca = `GP${Date.now().toString(36)}`;

test.describe('Jurídico: gerar petição', () => {
  test('preenche o modelo com o devedor, assina e salva', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const BASE = '/api/v1/juridico/cobrancas/devedores';
    const modelo = await criar('/api/v1/administrativo/documentos/templates', {
      titulo: `Cobrança ${marca}`,
      conteudo: '<p>{NOME_CLIENTE} cobra de {NOME_DEVEDOR} o valor de {VALOR_DIVIDA} ({VALOR_DIVIDA_EXTENSO}).</p>{TABELA_DIVIDA}',
    });
    const credor = await criar('/api/v1/pessoas', { tipo: 'pj', nome: `Credor ${marca}` });
    const pessoa = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Devedor ${marca}` });
    const devedor = await criar(BASE, { pessoaId: pessoa.id, credorId: credor.id });
    await criar(`${BASE}/${devedor.id}/dividas`, { vencimento: '2025-04-10', valor: 1250.5 });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto(`/juridico/cobrancas/devedores?busca=${marca}`);
    await page.locator('tbody tr', { hasText: `Devedor ${marca}` }).getByRole('button', { name: `Gerar petição de Devedor ${marca}` }).click();
    await expect(page.getByRole('heading', { name: 'Gerar Petição' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Devedor' })).toHaveValue(`Devedor ${marca}`);
    await expect(page.getByRole('combobox', { name: 'Cliente (credor)' })).toHaveValue(`Credor ${marca}`);

    await page.getByRole('button', { name: 'Gerar documento' }).click();
    await expect(page.getByText('Escolha o documento padronizado.')).toBeVisible();
    await page.getByLabel('Documento padronizado').selectOption({ label: `Cobrança ${marca}` });
    await page.getByRole('button', { name: 'Gerar documento' }).click();
    const texto = page.getByRole('textbox', { name: `Texto do documento Cobrança ${marca}` });
    await expect(texto).toContainText(`Credor ${marca} cobra de Devedor ${marca} o valor de`);
    await expect(texto).toContainText('mil duzentos e cinquenta reais e cinquenta centavos');
    await expect(texto.locator('table')).toContainText('10/04/2025');

    // Assinatura desenhada no quadro.
    await page.getByRole('button', { name: 'Assinar documento' }).click();
    const janela = page.getByRole('dialog', { name: 'Assinar documento' });
    await expect(janela.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
    const quadro = await janela.getByLabel('Quadro da assinatura').boundingBox();
    if (!quadro) throw new Error('quadro sem tamanho');
    await page.mouse.move(quadro.x + 40, quadro.y + 60);
    await page.mouse.down();
    await page.mouse.move(quadro.x + 160, quadro.y + 120, { steps: 8 });
    await page.mouse.move(quadro.x + 280, quadro.y + 50, { steps: 8 });
    await page.mouse.up();
    await janela.getByRole('button', { name: 'Confirmar' }).click();
    await expect(texto.getByRole('img', { name: 'Assinatura' })).toBeVisible();

    await page.getByRole('button', { name: 'Salvar documento' }).click();
    await expect(page.getByText('Documento salvo em Documentos Registrados.')).toBeVisible();
    const registrados = await (await request.get('/api/v1/administrativo/documentos/registrados', h)).json();
    const doc = (registrados.data as { id: number; titulo: string; conteudo: string }[]).find((d) => d.titulo === `Cobrança ${marca}`);
    expect(doc?.conteudo).toContain('data:image/png');

    // Limpeza.
    if (doc) await request.delete(`/api/v1/administrativo/documentos/registrados/${doc.id}`, h);
    await request.delete(`/api/v1/administrativo/documentos/templates/${modelo.id}`, h);
    await request.delete(`${BASE}/${devedor.id}`, h);
    for (const p of [pessoa, credor]) await request.delete(`/api/v1/pessoas/${p.id}`, h);
  });
});
