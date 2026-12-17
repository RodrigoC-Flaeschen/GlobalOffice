import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 5: publicações dos Diários.
 * Cria pela API um processo com número CNJ e um advogado (marca única), faz pela tela o
 * fluxo de destaques, exceções, inclusão, etapas, prazo, marcação em bloco, consulta,
 * configuração e nomes credenciados, e apaga tudo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `DI${Date.now().toString(36).slice(-6)}`;

/** Número CNJ válido e aleatório (dígito verificador módulo 97). */
const numeroCnj = () => {
  const n = String(Math.floor(Math.random() * 9_000_000) + 1_000_000);
  const resto = '2026' + '8' + '26' + '0100';
  const dv = String(98n - (BigInt(n + resto + '00') % 97n)).padStart(2, '0');
  return `${n}-${dv}.2026.8.26.0100`;
};

/** Hoje (AAAA-MM-DD), como o navegador vê. */
// Data de hoje no fuso do navegador dos testes (Brasília), não no do servidor do CI (UTC).
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

test.describe('Jurídico: publicações (Diários)', () => {
  test('destaques, exceções, gestor com etapas e prazo, consulta, configuração e credenciados', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const numero = numeroCnj();
    const cliente = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Cliente ${marca}` });
    const processo = await criar('/api/v1/juridico/processos', { pasta, tipo: 'judicial', numero });
    await criar(`/api/v1/juridico/processos/${processo.id}/partes`, { polo: 'cliente', pessoaId: cliente.id });
    const advogado = await criar('/api/v1/cadastros/advogados', { nome: `Advogada ${marca}`, oab: 'SP777' });
    // Publicação de um órgão que vai para as exceções: não pode aparecer nas listas.
    const oculta = await criar('/api/v1/juridico/publicacoes', {
      dataPublicacao: hoje(), conteudo: `Texto oculto ${marca}`, orgao: `Órgão Oculto ${marca}`,
    });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Destaques: a palavra fica marcada no texto.
    const palavra = `Intima${marca}`;
    await page.goto('/juridico/diarios/destaques');
    await expect(page.getByRole('heading', { name: 'Destaques nas Publicações' })).toBeVisible();
    await page.getByLabel('Palavra ou expressão').fill(palavra);
    await page.getByRole('button', { name: 'Incluir' }).click();
    await expect(page.getByText('Item incluído.')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: palavra })).toBeVisible();

    // Exceções - Órgãos.
    await page.goto('/juridico/diarios/excecoes-orgaos');
    await page.getByLabel('Órgão', { exact: true }).fill(`Órgão Oculto ${marca}`);
    await page.getByRole('button', { name: 'Incluir' }).click();
    await expect(page.getByText('Item incluído.')).toBeVisible();
    await page.getByLabel('Órgão', { exact: true }).fill(`Órgão Oculto ${marca}`);
    await page.getByRole('button', { name: 'Incluir' }).click();
    await expect(page.getByText('Este item já está na lista.')).toBeVisible();

    // Gestor: inclui à mão; o número liga a publicação ao processo.
    await page.goto(`/juridico/diarios/gestor?busca=${marca}`);
    await expect(page.getByRole('heading', { name: 'Gestor de Publicações' })).toBeVisible();
    await page.getByRole('button', { name: 'Incluir' }).click();
    const nova = page.getByRole('dialog');
    await nova.getByRole('button', { name: 'Gravar' }).click();
    await expect(nova.getByText('Cole o texto da publicação.')).toBeVisible();
    await nova.getByLabel('Nº do processo').fill(numero);
    await nova.getByLabel('Diário', { exact: true }).fill('DJE SP');
    await nova.getByLabel('Órgão').fill('Tribunal de Justiça');
    await nova.getByLabel('Vara').fill('1ª Vara Cível');
    await nova.getByLabel('Texto da publicação').fill(`Fica a parte ${palavra} para contestar em 15 dias. ${marca}`);
    await nova.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Publicação incluída.')).toBeVisible();

    const linha = page.locator('tbody tr', { hasText: 'Tribunal de Justiça' });
    await expect(linha).toHaveCount(1);
    await expect(page.locator('tbody tr', { hasText: `Órgão Oculto ${marca}` })).toHaveCount(0);
    await expect(linha.getByRole('link', { name: pasta })).toBeVisible();

    // Ver: palavra destacada e próxima etapa.
    await linha.getByRole('button', { name: /^Ver publicação/ }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByTestId('conteudo-publicacao').locator('mark')).toHaveText(palavra);
    await janela.getByRole('button', { name: 'Marcar como analisada' }).click();
    await expect(janela.getByRole('button', { name: 'Marcar como conferida' })).toBeVisible();
    await janela.getByRole('tab', { name: /Ocorrências/ }).click();
    await expect(janela).toContainText('Marcada como analisada');
    await janela.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.locator('tbody tr', { hasText: 'Tribunal de Justiça' })).toHaveCount(0);

    // Fila Analisadas: lança prazo ligado à publicação.
    await page.getByRole('tab', { name: /^Analisadas/ }).click();
    await expect(linha).toHaveCount(1);
    await linha.getByRole('button', { name: /^Lançar prazo/ }).click();
    const prazo = page.getByRole('dialog');
    await prazo.getByLabel('Prazo (dias úteis)').fill('15');
    await expect(prazo.getByLabel(/^Prazo fatal/)).not.toHaveValue('');
    await prazo.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Prazo incluído.')).toBeVisible();
    await page.getByRole('tab', { name: /^Com prazo/ }).click();
    await expect(linha).toContainText('com prazo');

    // Marcação em bloco.
    await page.getByLabel('Marcar todas').check();
    await page.getByLabel(/marcar como/).selectOption({ label: 'Conferida' });
    await page.getByRole('button', { name: 'Marcação em bloco' }).click();
    await expect(page.getByText(/publicaç(ão|ões) marcadas? como conferida/)).toBeVisible();
    await page.getByRole('tab', { name: /^Conferidas/ }).click();
    await expect(linha).toHaveCount(1);

    // Consulta: precisa de filtro; Totalização diária.
    await page.goto('/juridico/diarios/publicacoes');
    await expect(page.getByText('Escolha pelo menos um filtro para consultar')).toBeVisible();
    await page.getByLabel('Pesquisar publicações').fill(marca);
    await expect(linha).toHaveCount(1);
    await page.getByRole('button', { name: 'Totalização diária' }).click();
    await expect(page.getByTestId('totalizacao')).toContainText('DJE SP');

    // Configurações Diários: grava e lê de novo.
    await page.goto('/juridico/diarios/config');
    const ia = page.getByRole('group', { name: /sugerir os prazos/ });
    await ia.getByLabel('Sim').check();
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Configurações gravadas.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('group', { name: /sugerir os prazos/ }).getByLabel('Sim')).toBeChecked();
    await page.getByRole('group', { name: /sugerir os prazos/ }).getByLabel('Não').check();
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Configurações gravadas.')).toBeVisible();

    // Nomes credenciados.
    await page.goto('/juridico/diarios/nomes');
    await page.getByRole('button', { name: 'Novo' }).click();
    const cred = page.getByRole('dialog');
    const campo = cred.getByRole('combobox', { name: 'Advogado', exact: true });
    await campo.fill(`Advogada ${marca}`.slice(0, 12));
    await page.getByRole('option', { name: `Advogada ${marca}` }).click();
    await cred.getByLabel('Titular').check();
    await cred.getByLabel('Palavras-chave de envio').fill('citação\nintimação');
    await cred.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Advogado credenciado.')).toBeVisible();
    const credLinha = page.locator('tbody tr', { hasText: `Advogada ${marca}` });
    await expect(credLinha).toContainText('Envio: citação, intimação');
    await credLinha.getByRole('button', { name: /^Excluir credenciado/ }).click();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.getByText('Credenciado excluído.')).toBeVisible();

    // Limpeza.
    const prazos = await request.get(`/api/v1/juridico/prazos?processoId=${processo.id}&situacao=todos`, h);
    for (const z of (await prazos.json()).data.data) await request.delete(`/api/v1/juridico/prazos/${z.id}`, h);
    const pubs = await request.get(`/api/v1/juridico/publicacoes?busca=${marca}&fila=todas`, h);
    for (const p of (await pubs.json()).data.data) await request.delete(`/api/v1/juridico/publicacoes/${p.id}`, h);
    await request.delete(`/api/v1/juridico/publicacoes/${oculta.id}`, h);
    for (const tipo of ['destaque', 'excecao-orgao']) {
      const itens = await request.get(`/api/v1/juridico/diarios/listas/${tipo}`, h);
      for (const i of (await itens.json()).data) {
        if (i.texto.includes(marca)) await request.delete(`/api/v1/juridico/diarios/listas/${tipo}/${i.id}`, h);
      }
    }
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
    await request.delete(`/api/v1/cadastros/advogados/${advogado.id}`, h);
  });
});
