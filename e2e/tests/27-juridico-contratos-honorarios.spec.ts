import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 7 (parte 2): contratos de honorários.
 * Cria pela API o cliente, o processo e o tipo de contrato (marca única), registra o
 * contrato pela tela gerando as parcelas, faz o êxito nascer pela liquidação do
 * processo, mexe nas parcelas (quitar, editar), consulta e suspende. Apaga tudo no fim.
 * O cliente de demonstração não tem o Financeiro: os boletos ficam desabilitados.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `HN${Date.now().toString(36).slice(-6)}`;
const dia = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test.describe('Jurídico: contratos de honorários', () => {
  test('contrato gera as parcelas, o êxito vem da liquidação, parcelas são quitadas e consultadas', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const nomeCliente = `Cliente ${marca}`;
    const cliente = await criar('/api/v1/pessoas', { tipo: 'pf', nome: nomeCliente });
    const processo = await criar('/api/v1/juridico/processos', { pasta, tipo: 'judicial' });
    await criar(`/api/v1/juridico/processos/${processo.id}/partes`, { polo: 'cliente', pessoaId: cliente.id });
    const tipo = await criar('/api/v1/tabelas/tipos-contrato', { descricao: `Civil ${marca}` });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Cadastro: o processo do filtro e o cliente principal já vêm preenchidos.
    await page.goto(`/juridico/contratos-honorarios/cadastro?processoId=${processo.id}`);
    await expect(page.getByRole('heading', { name: 'Cadastro de Contratos de Honorários' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByRole('heading', { name: 'Novo contrato de honorários' })).toBeVisible();
    await expect(janela.getByRole('combobox', { name: 'Cliente' })).toHaveValue(nomeCliente);
    await janela.getByLabel('Tipo de contrato', { exact: true }).selectOption({ label: `Civil ${marca}` });
    await janela.getByLabel('Objeto do contrato').fill(`Ação de cobrança ${marca}`);
    await janela.getByLabel('Percentual (%)').fill('20');
    await expect(janela.getByText('A parcela de êxito é gerada quando o processo tiver o valor da liquidação.')).toBeVisible();
    await janela.getByLabel('Valor da entrada').fill('100000');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Informe o vencimento da entrada.')).toBeVisible();
    await janela.getByLabel('Vencimento da entrada').fill(dia(5));
    await janela.getByLabel('Nº de parcelas').fill('3');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Preencha o nº de parcelas, o valor e o 1º vencimento.')).toBeVisible();
    await janela.getByLabel('Valor da parcela').fill('50000');
    await janela.getByLabel('1º vencimento').fill(dia(35));
    await expect(janela.getByLabel('Gerar as parcelas ao gravar')).toBeChecked();
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText(/registrado, 4 parcelas geradas\./)).toBeVisible();
    const linha = page.locator('tbody tr', { hasText: nomeCliente });
    await expect(linha).toContainText('Ativo');
    await expect(linha).toContainText('Em aberto');
    await expect(linha).toContainText(/R\$\s2\.500,00/);
    // Sem o Financeiro contratado, não há boletos.
    await expect(linha.getByRole('button', { name: /^Gerar boletos \(exige o módulo Financeiro\)/ })).toBeDisabled();

    // O processo recebe o valor da liquidação: nasce a parcela de êxito (20%).
    const r = await request.put(`/api/v1/juridico/processos/${processo.id}`, { ...h, data: { valorLiquidacao: 10000 } });
    expect(r.ok(), await r.text()).toBeTruthy();

    // Parcelas: quita a entrada e muda o valor de uma fixa.
    await linha.getByRole('link', { name: /^Ver parcelas/ }).click();
    await expect(page.getByRole('heading', { name: 'Parcelas dos Contratos de Honorários' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await expect(page.locator('tbody tr', { hasText: 'Percentual no sucesso' })).toContainText(/R\$\s2\.000,00/);
    await expect(page.getByLabel('Totais das parcelas')).toContainText(/R\$\s4\.500,00/);
    await page.getByRole('button', { name: /^Quitar parcela: parcela 1 do contrato/ }).click();
    const edicao = page.getByRole('dialog');
    await expect(edicao.getByRole('heading', { name: 'Quitação da parcela' })).toBeVisible();
    await edicao.getByRole('button', { name: 'Quitar parcela' }).click();
    await expect(page.getByText('Parcela quitada.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Estornar pagamento: parcela 1 do contrato/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Editar parcela: parcela 1 do contrato/ })).toBeDisabled();
    await page.getByRole('button', { name: /^Editar parcela: parcela 2 do contrato/ }).click();
    await expect(edicao.getByRole('heading', { name: 'Edição da parcela' })).toBeVisible();
    await edicao.getByLabel('Valor', { exact: true }).fill('60000');
    await edicao.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Parcela alterada.')).toBeVisible();
    await expect(page.getByLabel('Totais das parcelas')).toContainText(/R\$\s4\.600,00/);
    await page.getByLabel('Quitadas').click();
    await expect(page.getByLabel('Quitadas')).toBeChecked();
    await expect(page.locator('tbody tr')).toHaveCount(1);

    // Consulta: filtro por tipo de parcela e as informações do contrato.
    await page.goto(`/juridico/contratos-honorarios/consulta?processoId=${processo.id}`);
    await expect(page.getByRole('heading', { name: 'Consulta Contratos de Honorários' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await page.getByLabel('Tipo de parcela').selectOption({ label: 'Percentual no sucesso' });
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.locator('tbody tr').getByRole('button', { name: /^Ver contrato/ }).click();
    const detalhe = page.getByRole('dialog');
    await expect(detalhe).toContainText('Percentual no sucesso: 20%');
    await expect(detalhe).toContainText(`Ação de cobrança ${marca}`);
    await expect(detalhe).toContainText('recebido em');
    await detalhe.getByRole('button', { name: 'Fechar' }).last().click();

    // Suspender: o contrato para de gerar parcelas.
    await page.goto(`/juridico/contratos-honorarios/cadastro?processoId=${processo.id}`);
    await linha.getByRole('button', { name: /^Suspender contrato/ }).click();
    await page.getByRole('button', { name: 'Suspender', exact: true }).click();
    await expect(page.getByText(/suspenso\./)).toBeVisible();
    await expect(linha).toContainText('Suspenso');
    await expect(linha.getByRole('button', { name: /^Contratos parados não geram parcelas/ }).first()).toBeDisabled();
    await expect(linha.getByRole('button', { name: /^Reativar contrato/ })).toBeVisible();

    // Limpeza.
    const contratos = await request.get(`/api/v1/juridico/honorarios?processoId=${processo.id}`, h);
    for (const c of (await contratos.json()).data.data as { id: number }[]) {
      const ps = await request.get(`/api/v1/juridico/honorarios/parcelas?contratoId=${c.id}&limit=100`, h);
      for (const p of (await ps.json()).data.data as { id: number; paga: boolean }[])
        if (p.paga) await request.delete(`/api/v1/juridico/honorarios/parcelas/${p.id}/pagamento`, h);
      await request.delete(`/api/v1/juridico/honorarios/${c.id}`, h);
    }
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
    await request.delete(`/api/v1/tabelas/tipos-contrato/${tipo.id}`, h);
  });
});
