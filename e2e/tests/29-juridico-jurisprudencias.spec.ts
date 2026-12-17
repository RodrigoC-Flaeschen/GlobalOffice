import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 9: registro e pesquisa de jurisprudências.
 * Cria pela API o ramo do direito e a classe (marca única), registra uma jurisprudência
 * pela tela, outra pela API, pesquisa por palavras na ementa (todas / sem), vê o registro
 * só para leitura, altera e exclui. Apaga tudo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;

test.describe('Jurídico: jurisprudências', () => {
  test('registra, pesquisa por palavras, altera e exclui', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const ramo = await criar('/api/v1/tabelas/ramos-direito', { descricao: `Civil ${marca}` });
    const classe = await criar('/api/v1/tabelas/classe-processos', { descricao: `Apelação ${marca}` });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Registro: a ementa é obrigatória.
    await page.goto('/juridico/jurisprudencias/registro');
    await expect(page.getByRole('heading', { name: 'Registro de Jurisprudências' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo', exact: true }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByRole('heading', { name: 'Nova jurisprudência' })).toBeVisible();
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Informe a ementa.')).toBeVisible();
    await janela.getByLabel('Ramo do direito', { exact: true }).selectOption({ label: `Civil ${marca}` });
    await janela.getByLabel('Classe do processo', { exact: true }).selectOption({ label: `Apelação ${marca}` });
    await janela.getByLabel('Data do julgamento').fill('2026-03-10');
    await janela.getByLabel('Publicação', { exact: true }).fill('DJe 55/2026');
    await janela.getByLabel('Ementa', { exact: true }).fill(`Responsabilidade civil ${marca}. Dano moral configurado.`);
    await janela.getByLabel('Decisão', { exact: true }).fill('Recurso provido por unanimidade.');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Jurisprudência registrada.')).toBeVisible();
    const linha = page.locator('tbody tr', { hasText: `Responsabilidade civil ${marca}` });
    await expect(linha).toContainText(`Apelação ${marca}`);
    await expect(linha).toContainText('10/03/2026');
    await expect(linha).toContainText('DJe 55/2026');
    // Campo de pesquisa acima da lista.
    await page.getByLabel('Pesquisar jurisprudências').fill(`dano moral ${marca}`);
    await expect(page.getByText(`Nenhum resultado para "dano moral ${marca}"`)).toBeVisible();
    await page.getByLabel('Pesquisar jurisprudências').fill(`Responsabilidade civil ${marca}`);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.getByLabel('Pesquisar jurisprudências').fill('');

    const outra = await criar('/api/v1/juridico/jurisprudencias', {
      ramoDireitoId: ramo.id,
      ementa: `Contrato bancário ${marca}. Juros abusivos.`,
    });

    // Pesquisa por palavras na ementa (sem diferenciar acentos).
    await page.goto('/juridico/jurisprudencias/pesquisa');
    await expect(page.getByRole('heading', { name: 'Pesquisa Jurisprudências' })).toBeVisible();
    // Filtra sozinho ao digitar: não há botão Filtrar; Apagar filtro fica fixo no alto.
    await expect(page.getByRole('button', { name: 'Filtrar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Apagar filtro' })).toBeVisible();
    const ementa = page.getByRole('group', { name: 'Ementa' });
    await ementa.getByLabel('Todas as palavras').fill(marca);
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await ementa.getByLabel('Sem as palavras').fill('moral');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr')).toContainText('Juros abusivos');
    await ementa.getByLabel('Sem as palavras').fill('');
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await ementa.getByLabel('Todas as palavras').fill(`${marca} responsabilidade`);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr')).toContainText('Responsabilidade civil');

    // Ver a jurisprudência: só leitura.
    await page.locator('tbody tr').getByRole('button', { name: /^Ver jurisprudência/ }).click();
    await expect(janela.getByRole('heading', { name: 'Registro de jurisprudência' })).toBeVisible();
    await expect(janela).toContainText('Recurso provido por unanimidade.');
    await expect(janela).toContainText(`Civil ${marca}`);
    await expect(janela.getByRole('button', { name: 'Gravar' })).toHaveCount(0);
    await janela.getByRole('button', { name: 'Fechar' }).last().click();
    await page.getByRole('button', { name: 'Apagar filtro' }).click();
    await expect(ementa.getByLabel('Todas as palavras')).toHaveValue('');

    // Alterar e excluir no registro.
    await page.goto('/juridico/jurisprudencias/registro');
    await linha.getByRole('button', { name: /^Alterar/ }).click();
    await expect(janela.getByRole('heading', { name: 'Alteração de jurisprudência' })).toBeVisible();
    await janela.getByLabel('Decisão', { exact: true }).fill('Recurso parcialmente provido.');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Jurisprudência alterada.')).toBeVisible();
    await linha.getByRole('button', { name: /^Excluir/ }).click();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.getByText('Jurisprudência excluída.')).toBeVisible();
    await expect(linha).toHaveCount(0);

    // Limpeza.
    await request.delete(`/api/v1/juridico/jurisprudencias/${outra.id}`, h);
    await request.delete(`/api/v1/tabelas/ramos-direito/${ramo.id}`, h);
    await request.delete(`/api/v1/tabelas/classe-processos/${classe.id}`, h);
  });
});
