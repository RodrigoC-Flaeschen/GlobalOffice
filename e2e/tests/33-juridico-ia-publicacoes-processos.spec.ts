import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 10: IA no Gestor de publicações e nos Processos.
 * A homologação não tem chave de IA: primeiro confere o aviso; depois simula a IA na
 * rede do navegador (page.route) para seguir a análise da publicação, os prazos
 * sugeridos (lançando um deles) e a situação do processo. Nenhuma IA real é chamada.
 */
const marca = `IA${Date.now().toString(36)}`;
const pasta = `IA${Date.now().toString(36).slice(-6)}`;

// Data de hoje no fuso do navegador dos testes (Brasília), não no do servidor do CI (UTC).
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

test.describe('Jurídico: IA em publicações e processos', () => {
  test('aviso sem chave, análise da publicação, prazos sugeridos e situação do processo', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const cliente = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Cliente ${marca}` });
    const processo = await criar('/api/v1/juridico/processos', { pasta, tipo: 'judicial' });
    await criar(`/api/v1/juridico/processos/${processo.id}/partes`, { polo: 'cliente', pessoaId: cliente.id });
    const publicacao = await criar('/api/v1/juridico/publicacoes', {
      dataPublicacao: hoje(),
      diario: 'DJEN',
      conteudo: `Intime-se o réu para contestar no prazo legal. ${marca}`,
    });
    await request.patch(`/api/v1/juridico/publicacoes/${publicacao.id}/processo`, { ...h, data: { processoId: processo.id } });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Sem chave cadastrada: a janela avisa e não deixa enviar.
    await page.goto(`/juridico/processos/cadastro?busca=${pasta}`);
    const linhaProcesso = page.locator('tbody tr', { hasText: pasta });
    await linhaProcesso.getByRole('button', { name: `Situação do processo ${pasta} pela IA` }).click();
    let janela = page.getByRole('dialog', { name: 'Situação do processo pela IA' });
    await expect(janela.getByText('Nenhuma IA configurada. Peça à Qualidata para cadastrar a chave.')).toBeVisible();
    await expect(janela.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    await janela.getByRole('button', { name: 'Fechar' }).first().click();

    // Daqui em diante, a IA é simulada na rede do navegador.
    await page.route('**/api/v1/juridico/anamnese/ias', (r) =>
      r.fulfill({ json: { data: [{ provedor: 'claude', nome: 'Claude (Anthropic)' }, { provedor: 'gemini', nome: 'Google Gemini' }] } }),
    );
    let perguntaEnviada: { provedor?: string; pergunta?: string } = {};
    await page.route(`**/api/v1/juridico/ia/publicacoes/${publicacao.id}/consultar`, (r) => {
      perguntaEnviada = r.request().postDataJSON();
      return r.fulfill({ json: { data: { resposta: 'Resumo: o réu foi intimado para contestar em 15 dias úteis.' } } });
    });
    await page.route(`**/api/v1/juridico/ia/publicacoes/${publicacao.id}/prazos/consultar`, (r) =>
      r.fulfill({
        json: {
          data: {
            dataInicial: hoje(),
            prazos: [{ descricao: 'Contestação', dias: 15, contagem: 'uteis', fundamento: 'art. 335 do CPC', prazoFatal: hoje() }],
          },
        },
      }),
    );
    await page.route(`**/api/v1/juridico/ia/processos/${processo.id}/consultar`, (r) =>
      r.fulfill({ json: { data: { resposta: 'O processo aguarda a contestação do réu.' } } }),
    );

    // Gestor: análise com IA pela linha da publicação.
    await page.goto(`/juridico/diarios/gestor?busca=${marca}&fila=todas`);
    const linha = page.locator('tbody tr', { hasText: pasta });
    await linha.getByRole('button', { name: `Análise com IA da publicação ${publicacao.id}` }).click();
    janela = page.getByRole('dialog', { name: 'Análise com inteligência artificial' });
    await janela.getByLabel('Inteligência artificial').selectOption('gemini');
    await janela.getByLabel('Pergunta').fill('Qual o prazo para contestar?');
    await janela.getByRole('button', { name: 'Enviar' }).click();
    await expect(janela.getByText('Resumo: o réu foi intimado para contestar em 15 dias úteis.')).toBeVisible();
    expect(perguntaEnviada).toEqual({ provedor: 'gemini', pergunta: 'Qual o prazo para contestar?' });
    await janela.getByRole('button', { name: 'Fechar' }).first().click();

    // Prazos sugeridos, a partir da janela da publicação; "Lançar prazo" abre o prazo preenchido.
    await linha.getByRole('button', { name: `Ver publicação ${publicacao.id}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Prazos sugeridos pela IA' }).click();
    janela = page.getByRole('dialog', { name: 'Prazos sugeridos pela IA' });
    await janela.getByRole('button', { name: 'Sugerir prazos' }).click();
    const sugeridos = janela.getByRole('list', { name: 'Prazos sugeridos' });
    await expect(sugeridos).toContainText('Contestação');
    await expect(sugeridos).toContainText('15 dias úteis');
    await expect(sugeridos).toContainText('art. 335 do CPC');
    await sugeridos.getByRole('button', { name: 'Lançar prazo' }).click();
    const prazo = page.getByRole('dialog');
    await expect(prazo.getByLabel('Prazo (dias úteis)')).toHaveValue('15');
    await expect(prazo.getByLabel('Detalhamento')).toHaveValue(/^Contestação \(sugerido pela IA\) - art\. 335 do CPC/);
    await expect(prazo.getByLabel(/^Prazo fatal/)).not.toHaveValue('');
    await prazo.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Prazo incluído.')).toBeVisible();

    // Processos: situação do processo pela IA.
    await page.goto(`/juridico/processos/cadastro?busca=${pasta}`);
    await linhaProcesso.getByRole('button', { name: `Situação do processo ${pasta} pela IA` }).click();
    janela = page.getByRole('dialog', { name: 'Situação do processo pela IA' });
    await expect(janela.getByLabel('Pergunta')).toHaveCount(0);
    await janela.getByRole('button', { name: 'Enviar' }).click();
    await expect(janela.getByText('O processo aguarda a contestação do réu.')).toBeVisible();

    // Limpeza.
    const prazos = await request.get(`/api/v1/juridico/prazos?processoId=${processo.id}&situacao=todos`, h);
    for (const z of (await prazos.json()).data.data) await request.delete(`/api/v1/juridico/prazos/${z.id}`, h);
    await request.delete(`/api/v1/juridico/publicacoes/${publicacao.id}`, h);
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
  });
});
