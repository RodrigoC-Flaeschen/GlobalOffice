import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 8: RPV / precatórios.
 * Cria pela API o cliente e o processo (marca única), registra um RPV pela tela, muda a
 * situação (vira "Disponível p/ levantar" e entra no histórico), dá baixa com o valor
 * levantado, baixa em lote um precatório criado pela API, desfaz a baixa e exclui.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `RP${Date.now().toString(36).slice(-6)}`;

test.describe('Jurídico: RPV / precatórios', () => {
  test('registra, muda a situação, dá baixa (uma e em lote), desfaz e exclui', async ({ page, request }) => {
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

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto(`/juridico/rpv-precatorios?processoId=${processo.id}`);
    await expect(page.getByRole('heading', { name: 'RPV / Precatórios' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Em aberto/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Nenhum resultado para os filtros escolhidos')).toBeVisible();

    // Filtros com os nomes novos e pesquisa acima da lista (sem o campo Procurar).
    await expect(page.getByLabel('Data inicial (desde)')).toBeVisible();
    await expect(page.getByLabel('Data final (até)')).toBeVisible();
    await expect(page.getByLabel('Procurar')).toHaveCount(0);
    await expect(page.getByLabel('Pesquisar requisitórios')).toBeVisible();

    // Novo: o processo do filtro já vem escolhido; o tipo é obrigatório.
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByRole('heading', { name: 'Novo requisitório' })).toBeVisible();
    await expect(janela.getByRole('combobox', { name: 'Processo' })).toHaveValue(pasta);
    // Num novo não aparecem as datas "Desde" e "Expedição".
    await expect(janela.getByLabel('Desde')).toHaveCount(0);
    await expect(janela.getByLabel('Expedição')).toHaveCount(0);
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Escolha o tipo.')).toBeVisible();
    await janela.getByLabel('Tipo', { exact: true }).selectOption({ label: 'RPV' });
    await janela.getByLabel('Valor (R$)').fill('1500000');
    await janela.getByLabel('Nº da requisição').fill(`REQ-${marca}`);
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Requisitório registrado.')).toBeVisible();
    const linha = page.locator('tbody tr', { hasText: pasta });
    await expect(linha).toHaveCount(1);
    await expect(linha).toContainText(nomeCliente); // o cliente principal do processo
    await expect(linha).toContainText('Expedição determinada');
    await expect(linha).toContainText(/R\$\s15\.000,00/);
    // Sem executor, não há para quem mandar o e-mail.
    await expect(linha.getByRole('button', { name: /^Enviar e-mail ao executor \(escolha o executor/ })).toBeDisabled();

    // Nova situação: fica disponível para levantar e o histórico registra a mudança.
    await linha.getByRole('button', { name: /^Detalhes e gestão/ }).click();
    await expect(janela.getByRole('heading', { name: 'Requisitório - detalhes e gestão' })).toBeVisible();
    await janela.getByLabel('Situação', { exact: true }).selectOption({ label: 'Disponível para levantamento' });
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Requisitório alterado.')).toBeVisible();
    await expect(linha).toContainText('Disponível para levantamento');
    await page.getByRole('button', { name: /^Disponível p\/ levantar/ }).click();
    await expect(linha).toHaveCount(1);
    await linha.getByRole('button', { name: /^Detalhes e gestão/ }).click();
    const historico = janela.getByRole('region', { name: 'Histórico do requisitório' });
    await expect(historico).toContainText('Expedição determinada → Disponível para levantamento');
    await expect(historico).toContainText('Requisitório registrado');
    await janela.getByRole('button', { name: 'Fechar' }).last().click();

    // Dar baixa com o valor levantado: sai dos abertos e vai para os baixados.
    await linha.getByRole('button', { name: /^Dar baixa: valor levantado/ }).click();
    const baixa = page.getByRole('dialog');
    await expect(baixa.getByLabel('Valor levantado')).toHaveValue('15.000,00');
    await baixa.getByLabel('Valor levantado').fill('1480000');
    await baixa.getByRole('button', { name: 'Dar baixa' }).click();
    await expect(page.getByText('Baixa registrada.')).toBeVisible();
    await expect(linha).toHaveCount(0);
    await page.getByRole('button', { name: /^Baixados/ }).click();
    await expect(linha).toContainText('Baixado');
    await expect(linha).toContainText(/R\$\s14\.800,00 levantado/);

    // Baixa em lote dos marcados (um precatório criado pela API).
    await criar('/api/v1/juridico/requisitorios', { processoId: processo.id, tipo: 'precatorio', situacao: 'expedido' });
    await page.getByRole('button', { name: /^Em aberto/ }).click();
    await expect(linha).toContainText('Precatório');
    await expect(page.getByRole('button', { name: 'Baixar marcados' })).toBeDisabled();
    await linha.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Baixar marcados (1)' }).click();
    await expect(baixa.getByRole('heading', { name: 'Dar baixa: valor levantado' })).toBeVisible();
    await expect(baixa).toContainText('Baixar 1 requisitório marcado');
    await baixa.getByRole('button', { name: 'Dar baixa' }).click();
    await expect(page.getByText('1 requisitório baixado.')).toBeVisible();
    await expect(page.getByText('Nenhum resultado para os filtros escolhidos')).toBeVisible();

    // Desfazer a baixa do precatório e excluí-lo.
    await page.getByRole('button', { name: /^Baixados/ }).click();
    await expect(page.locator('tbody tr', { hasText: pasta })).toHaveCount(2);
    const precatorio = page.locator('tbody tr', { hasText: 'Precatório' });
    await precatorio.getByRole('button', { name: /^Desfazer a baixa/ }).click();
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    await expect(page.getByText('Baixa desfeita.')).toBeVisible();
    await page.getByRole('button', { name: /^Em aberto/ }).click();
    await precatorio.getByRole('button', { name: /^Excluir/ }).click();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.getByText('Requisitório excluído.')).toBeVisible();
    await expect(page.getByText('Nenhum resultado para os filtros escolhidos')).toBeVisible();

    // Limpeza (os requisitórios saem com o processo).
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
  });
});
