import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 7 (parte 1): Financeiro jurídico e acordos.
 * Cria pela API um processo, o devedor e os itens das tabelas (marca única), faz o fluxo
 * pela tela (lançamentos, acordo com parcelas, pagamento, andamento, consulta) e apaga
 * tudo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `AC${Date.now().toString(36).slice(-6)}`;
const dia = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test.describe('Jurídico: financeiro do processo e acordos', () => {
  test('lançamentos com saldo; acordo gera parcelas, recebe pagamento e aparece na consulta', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const cliente = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Cliente ${marca}` });
    const devedor = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Devedor ${marca}` });
    const processo = await criar('/api/v1/juridico/processos', { pasta, tipo: 'judicial' });
    await criar(`/api/v1/juridico/processos/${processo.id}/partes`, { polo: 'cliente', pessoaId: cliente.id });
    const itens = {
      'tipos-movimento': await criar('/api/v1/tabelas/tipos-movimento', { descricao: `Custas ${marca}` }),
      'fases-acordo': await criar('/api/v1/tabelas/fases-acordo', { descricao: `Negociação ${marca}` }),
      'situacoes-acordo': await criar('/api/v1/tabelas/situacoes-acordo', { descricao: `Em andamento ${marca}` }),
      'opcoes-pagamento': await criar('/api/v1/tabelas/opcoes-pagamento', { descricao: `Boleto bancário ${marca}` }),
    };

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Sem processo escolhido, Novo avisa para selecionar um.
    await page.goto('/juridico/financeiro');
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    await expect(page.getByText('Selecione um processo.')).toBeVisible();
    await expect(page.getByLabel('Pesquisar lançamentos')).toBeDisabled();

    // Financeiro jurídico: débito e crédito realizados, saldo no rodapé.
    await page.goto(`/juridico/financeiro?processoId=${processo.id}`);
    await expect(page.getByRole('heading', { name: 'Financeiro Jurídico' })).toBeVisible();
    await expect(page.getByText('Nenhum lançamento neste processo')).toBeVisible();
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const lanc = page.getByRole('dialog');
    await expect(lanc.getByRole('heading', { name: `Novo lançamento · ${pasta}` })).toBeVisible();
    await lanc.getByLabel('Valor previsto').fill('15000');
    await lanc.getByLabel('Tipo de movimento', { exact: true }).selectOption({ label: `Custas ${marca}` });
    await lanc.getByLabel('Valor realizado').fill('15000');
    await lanc.getByRole('button', { name: 'Gravar' }).click();
    await expect(lanc.getByText('Informe a data do realizado.')).toBeVisible();
    await lanc.getByLabel('Data', { exact: true }).nth(1).fill(dia(-2));
    await lanc.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Lançamento incluído.')).toBeVisible();
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    await lanc.getByLabel('Crédito').click();
    await expect(lanc.getByLabel('Crédito')).toBeChecked();
    await lanc.getByLabel('Valor previsto').fill('100000');
    await lanc.getByLabel('Data', { exact: true }).nth(1).fill(dia(-1));
    await lanc.getByLabel('Valor realizado').fill('100000');
    await lanc.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Lançamento incluído.')).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody tr').first()).toContainText(`Custas ${marca}`);
    await expect(page.getByLabel('Saldo realizado')).toHaveText(/^R\$\s850,00$/);

    // Cadastro de acordos: entrada e 3 parcelas, pagas com boleto.
    await page.goto(`/juridico/acordos/cadastro?processoId=${processo.id}`);
    await expect(page.getByRole('heading', { name: 'Cadastro de Acordos' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByRole('heading', { name: `Novo acordo · ${pasta}` })).toBeVisible();
    const campoDevedor = janela.getByRole('combobox', { name: 'Cliente / Devedor' });
    await campoDevedor.fill(`Devedor ${marca}`);
    await page.getByRole('option', { name: `Devedor ${marca}` }).click();
    await janela.getByLabel('Valor inicial').fill('200000');
    await janela.getByLabel('Fase', { exact: true }).selectOption({ label: `Negociação ${marca}` });
    await janela.getByLabel('Situação', { exact: true }).selectOption({ label: `Em andamento ${marca}` });
    await janela.getByLabel('Forma de pagamento', { exact: true }).selectOption({ label: `Boleto bancário ${marca}` });
    await janela.getByLabel('Valor da entrada').fill('50000');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Informe o vencimento da entrada.')).toBeVisible();
    await janela.getByLabel('Vencimento da entrada').fill(dia(5));
    await janela.locator('#acordo-parc-0-qtd').fill('3');
    await janela.locator('#acordo-parc-0-valor').fill('30000');
    await janela.locator('#acordo-parc-0-venc').fill(dia(35));
    await expect(janela.getByText(/Serão 4 parcelas, total de R\$\s1\.400,00/)).toBeVisible();
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Acordo registrado.')).toBeVisible();
    const linha = page.locator('tbody tr', { hasText: `Devedor ${marca}` });
    await expect(linha).toContainText('Em aberto');
    await expect(linha).toContainText(`Em andamento ${marca}`);

    // Parcelas: paga a entrada.
    const nomeAcordo = /do processo/;
    await linha.getByRole('button', { name: /^Parcelas do acordo/ }).click();
    const parcelas = page.getByRole('dialog');
    await expect(parcelas.locator('tbody tr')).toHaveCount(4);
    await parcelas.getByRole('button', { name: 'Registrar o pagamento da parcela 1' }).click();
    await parcelas.getByRole('button', { name: 'Confirmar pagamento' }).click();
    await expect(parcelas.getByRole('button', { name: 'Estornar o pagamento da parcela 1' })).toBeVisible();
    await expect(parcelas).toContainText(/pago R\$\s500,00/);
    await parcelas.getByRole('button', { name: 'Fechar' }).last().click();

    // Com parcela paga, a entrada e o parcelamento ficam travados na edição.
    await linha.getByRole('button', { name: /^Editar acordo/ }).click();
    await expect(janela.getByText('Este acordo já tem parcelas pagas')).toBeVisible();
    await expect(janela.getByLabel('Valor da entrada')).toBeDisabled();
    await janela.getByLabel('Data', { exact: true }).fill(dia(0));
    await janela.getByLabel('Valor homologado').fill('140000');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Acordo alterado.')).toBeVisible();

    // Andamento do acordo.
    await linha.getByRole('button', { name: /^Andamentos do acordo/ }).click();
    const andamentos = page.getByRole('dialog');
    await andamentos.getByLabel('Andamento').fill(`Acordo homologado ${marca}`);
    await andamentos.getByRole('button', { name: 'Incluir andamento' }).click();
    await expect(andamentos.locator('li', { hasText: `Acordo homologado ${marca}` })).toBeVisible();
    await andamentos.getByRole('button', { name: 'Fechar' }).last().click();

    // Consulta: filtro de homologados e o detalhe só para leitura.
    await page.goto(`/juridico/acordos/consulta?processoId=${processo.id}`);
    await expect(page.getByRole('heading', { name: 'Consulta Acordos' })).toBeVisible();
    await page.getByLabel('Em andamento', { exact: true }).click();
    await expect(page.getByLabel('Em andamento', { exact: true })).toBeChecked();
    await expect(page.locator('tbody tr')).toHaveCount(0);
    await page.getByLabel('Acordo homologado').click();
    await expect(page.getByLabel('Acordo homologado')).toBeChecked();
    await page.locator('tbody tr', { hasText: `Devedor ${marca}` }).getByRole('button', { name: nomeAcordo }).click();
    const detalhe = page.getByRole('dialog');
    await expect(detalhe).toContainText(/R\$\s1\.400,00/);
    await expect(detalhe).toContainText('pago em');
    await expect(detalhe).toContainText(`Acordo homologado ${marca}`);
    await expect(detalhe).toContainText('Boletos gerados');

    // Limpeza.
    const acordos = await request.get(`/api/v1/juridico/acordos?processoId=${processo.id}`, h);
    for (const a of (await acordos.json()).data.data as { id: number }[]) {
      const ps = await request.get(`/api/v1/juridico/acordos/${a.id}/parcelas`, h);
      for (const p of (await ps.json()).data.parcelas as { id: number; paga: boolean }[])
        if (p.paga) await request.delete(`/api/v1/juridico/acordos/${a.id}/parcelas/${p.id}/pagamento`, h);
      await request.delete(`/api/v1/juridico/acordos/${a.id}`, h);
    }
    const lancs = await request.get(`/api/v1/juridico/lancamentos?processoId=${processo.id}`, h);
    for (const l of (await lancs.json()).data.linhas as { id: number }[])
      await request.delete(`/api/v1/juridico/lancamentos/${l.id}`, h);
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
    for (const [tipo, item] of Object.entries(itens))
      await request.delete(`/api/v1/tabelas/${tipo}/${(item as { id: number }).id}`, h);
  });
});
