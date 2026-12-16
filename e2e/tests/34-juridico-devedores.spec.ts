import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico › Cobranças/Execuções (módulo exclusivo): Cadastro de devedores.
 * Pela tela: cadastra o devedor junto com a pessoa nova, registra as parcelas da dívida,
 * abre a planilha de cálculo com as parcelas, registra o ajuizamento (cria o processo) e
 * um acordo extrajudicial antes disso. Apaga tudo no fim.
 */
const marca = `DV${Date.now().toString(36)}`;
const nome = `Devedor ${marca}`;

test.describe('Jurídico: cadastro de devedores', () => {
  test('devedor com pessoa nova, parcelas, planilha, acordo extrajudicial e ajuizamento', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const credor = await criar('/api/v1/pessoas', { tipo: 'pj', nome: `Credor ${marca}` });
    const itens = {
      'fases-acordo': await criar('/api/v1/tabelas/fases-acordo', { descricao: `Negociação ${marca}` }),
      'situacoes-acordo': await criar('/api/v1/tabelas/situacoes-acordo', { descricao: `Em andamento ${marca}` }),
      'opcoes-pagamento': await criar('/api/v1/tabelas/opcoes-pagamento', { descricao: `Boleto ${marca}` }),
    };

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/cobrancas/devedores');
    await expect(page.getByRole('heading', { name: 'Cadastro de Devedores' })).toBeVisible();

    // Novo devedor, cadastrando a pessoa na mesma janela.
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    let janela = page.getByRole('dialog', { name: 'Novo devedor' });
    await janela.getByRole('button', { name: 'Incluir devedor' }).click();
    await expect(janela.getByText('Escolha o devedor ou cadastre a pessoa.')).toBeVisible();
    await janela.getByRole('button', { name: 'Cadastrar nova pessoa' }).click();
    await janela.getByLabel('Nome do devedor').fill(nome);
    await janela.getByRole('combobox', { name: 'Credor (cliente)' }).fill(`Credor ${marca}`);
    await page.getByRole('option', { name: `Credor ${marca}` }).click();
    await janela.getByLabel('Matrícula').fill(`M-${marca}`);
    await janela.getByLabel('UF').selectOption('SP');
    await janela.getByRole('button', { name: 'Incluir devedor' }).click();
    janela = page.getByRole('dialog', { name: `Devedor · ${nome}` });
    await expect(janela.getByText('Devedor incluído. Agora registre as parcelas da dívida.')).toBeVisible();

    // Parcelas da dívida.
    await janela.getByRole('button', { name: 'Incluir parcela' }).click();
    await expect(janela.getByText('Informe o vencimento.')).toBeVisible();
    await janela.getByLabel('Competência').fill('2025-01');
    await janela.getByLabel('Vencimento').fill('2025-02-10');
    await janela.getByLabel('Valor original').fill('20000');
    await janela.getByRole('button', { name: 'Incluir parcela' }).click();
    await expect(janela.getByText('Parcela incluída.')).toBeVisible();
    await janela.getByLabel('Competência').fill('2025-02');
    await janela.getByLabel('Vencimento').fill('2025-03-10');
    await janela.getByLabel('Valor original').fill('15075');
    await janela.getByRole('button', { name: 'Incluir parcela' }).click();
    const parcelas = janela.getByRole('table', { name: 'Parcelas registradas' });
    await expect(parcelas.locator('tbody tr')).toHaveCount(2);
    await expect(janela.getByText(/Dívida original:\s*R\$\s350,75/)).toBeVisible();
    await janela.getByRole('button', { name: 'Fechar' }).last().click();

    const linha = page.locator('tbody tr', { hasText: nome });
    await expect(linha).toContainText('R$ 350,75');
    await expect(linha).toContainText('2 parcelas');
    await expect(linha).toContainText('Não ajuizado');

    // Filtro por ajuizamento e valor.
    await page.getByLabel('Ajuizados', { exact: true }).click();
    await expect(page.getByLabel('Ajuizados', { exact: true })).toBeChecked();
    await expect(page.locator('tbody tr', { hasText: nome })).toHaveCount(0);
    await page.getByLabel('Não ajuizados').click();
    await expect(linha).toBeVisible();

    // Planilha de cálculo com as parcelas.
    await linha.getByRole('button', { name: `Planilha de cálculo de ${nome}` }).click();
    await expect(page).toHaveURL(/atualizacao-monetaria\?devedor=/);
    await expect(page.getByText(new RegExp(`Parcelas da dívida de ${nome} carregadas`))).toBeVisible();
    await expect(page.getByText('Competência 01/2025')).toBeVisible();
    await page.goBack();

    // Acordo extrajudicial (ainda sem processo).
    await linha.getByRole('button', { name: `Registrar acordo de ${nome}` }).click();
    const acordo = page.getByRole('dialog', { name: 'Novo acordo extrajudicial' });
    await expect(acordo.getByLabel('Acordo extrajudicial (sem processo, só com o devedor)')).toBeChecked();
    await acordo.getByLabel('Valor inicial').fill('35075');
    await acordo.getByLabel('Fase', { exact: true }).selectOption({ label: `Negociação ${marca}` });
    await acordo.getByLabel('Situação', { exact: true }).selectOption({ label: `Em andamento ${marca}` });
    await acordo.getByLabel('Forma de pagamento', { exact: true }).selectOption({ label: `Boleto ${marca}` });
    await acordo.locator('#acordo-parc-0-qtd').fill('1');
    await acordo.locator('#acordo-parc-0-valor').fill('35075');
    await acordo.locator('#acordo-parc-0-venc').fill('2027-01-10');
    await acordo.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Acordo registrado.')).toBeVisible();
    await expect(linha).toContainText('1 acordo');

    // Ajuizamento: cria o processo com as partes.
    await linha.getByRole('button', { name: `Registrar ajuizamento de ${nome}` }).click();
    const ajuizamento = page.getByRole('dialog', { name: 'Registrar ajuizamento do processo' });
    await ajuizamento.getByLabel('Nº do processo').fill(`0000001-${marca}`);
    await expect(ajuizamento.getByLabel('Valor da causa')).toHaveValue('350,75');
    await ajuizamento.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Processo cadastrado e ligado ao devedor.')).toBeVisible();
    await page.getByLabel('Ajuizados', { exact: true }).click();
    await expect(linha).toBeVisible();
    await expect(linha.getByRole('button', { name: `Desfazer ajuizamento de ${nome}` })).toBeVisible();

    // Limpeza.
    const lista = await (await request.get(`/api/v1/juridico/cobrancas/devedores?busca=${marca}`, h)).json();
    for (const d of lista.data.data as { id: number; pessoaId: number; processoId: number | null }[]) {
      const acordos = await (await request.get(`/api/v1/juridico/acordos?devedorId=${d.pessoaId}`, h)).json();
      for (const a of acordos.data.data as { id: number }[]) await request.delete(`/api/v1/juridico/acordos/${a.id}`, h);
      await request.delete(`/api/v1/juridico/cobrancas/devedores/${d.id}`, h);
      if (d.processoId) await request.delete(`/api/v1/juridico/processos/${d.processoId}`, h);
      await request.delete(`/api/v1/pessoas/${d.pessoaId}`, h);
    }
    for (const [tipo, item] of Object.entries(itens)) await request.delete(`/api/v1/tabelas/${tipo}/${item.id}`, h);
    await request.delete(`/api/v1/pessoas/${credor.id}`, h);
  });
});
