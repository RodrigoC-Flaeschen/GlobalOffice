import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 3: andamentos e prazos.
 * Cria pela API um processo com cliente (marca única), faz o fluxo pela tela e exclui o
 * processo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `A${Date.now().toString(36).slice(-7)}`;

/** Hoje (AAAA-MM-DD) e daqui a n dias, como o navegador vê. */
const dia = (n = 0) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const br = (iso: string) => iso.split('-').reverse().join('/');

test.describe('Jurídico: andamentos e prazos', () => {
  test('inclui andamento e prazo calculado em dias úteis, cumpre e consulta', async ({ page, request }) => {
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
    const compromisso = await criar('/api/v1/tabelas/compromissos-prazos', { descricao: `Contestação ${marca}` });
    const calculo = await request.get(`/api/v1/juridico/prazos/calcular?dataInicial=${dia()}&dias=5`, h);
    const prazoFatal = (await calculo.json()).data.prazoFatal as string;

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Atalho na lista de processos abre os andamentos do processo.
    await page.goto(`/juridico/processos/cadastro?busca=${pasta}`);
    await page.getByRole('button', { name: `Andamentos do processo ${pasta}` }).click();
    await expect(page.getByRole('heading', { name: 'Cadastro de Andamentos' })).toBeVisible();
    await expect(page.getByText(`Cliente ${marca}`)).toBeVisible();
    await expect(page.getByText('Nenhum andamento neste processo')).toBeVisible();
    await expect(page.getByLabel('Pesquisar andamentos')).toBeEnabled();

    // O "+" ao lado do processo abre o cadastro de processo numa janela, sem sair da tela.
    await page.getByRole('button', { name: 'Cadastrar processo' }).click();
    await expect(page.getByRole('dialog', { name: 'Novo processo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cadastro de Andamentos' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).first().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Novo andamento, em vermelho.
    await page.getByRole('button', { name: 'Novo' }).click();
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Escreva o andamento.')).toBeVisible();
    await page.getByLabel('Andamento', { exact: true }).fill(`Intimação para contestar ${marca}`);
    await page.getByLabel('Despacho').fill('Cite-se.');
    await page.getByLabel('Vermelho').check();
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Andamento incluído.')).toBeVisible();
    const linhaAndamento = page.locator('tbody tr', { hasText: `Intimação para contestar ${marca}` });
    await expect(linhaAndamento).toContainText(br(dia()));
    await expect(linhaAndamento).toContainText('Cite-se.');

    // Prazos do processo: o prazo fatal é calculado ao digitar os dias.
    await page.getByRole('link', { name: 'Ver os prazos deste processo' }).click();
    await expect(page.getByRole('heading', { name: 'Cadastro de Prazos' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo' }).click();
    await expect(page.getByRole('heading', { name: `Novo prazo · ${pasta}` })).toBeVisible();
    const janela = page.getByRole('dialog');
    await janela.getByLabel('Data inicial').fill(dia());
    await janela.getByLabel('Prazo (dias úteis)').fill('5');
    await expect(janela.getByLabel(/^Prazo fatal/)).toHaveValue(prazoFatal);
    await janela.getByLabel('Compromisso', { exact: true }).selectOption({ label: `Contestação ${marca}` });
    await expect(janela.getByLabel('Cor de destaque')).toHaveCount(0);
    await janela.getByLabel('Detalhamento').fill(`Contestar ${marca}`);
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Prazo incluído.')).toBeVisible();
    const linhaPrazo = page.locator('tbody tr', { hasText: `Contestação ${marca}` });
    await expect(linhaPrazo).toContainText(br(prazoFatal));
    await expect(linhaPrazo).toContainText('Em aberto');
    await expect(linhaPrazo).toContainText(`Cliente ${marca}`);

    // Cumprir: sai dos abertos e aparece em "Cumpridos".
    await linhaPrazo.getByRole('button', { name: /^Cumprir prazo/ }).click();
    await page.getByLabel('Observação').fill('Protocolado.');
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Prazo cumprido.')).toBeVisible();
    await expect(linhaPrazo).toHaveCount(0);
    await page.getByLabel('Cumpridos').click();
    await expect(page.getByLabel('Cumpridos')).toBeChecked();
    await expect(linhaPrazo).toContainText('Cumprido');

    // Consulta Prazos Judiciais: mesmos filtros, com Imprimir.
    await page.goto(`/juridico/prazos/consulta?processoId=${processo.id}&situacao=cumpridos`);
    await expect(page.getByRole('heading', { name: 'Consulta Prazos Judiciais' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
    await expect(linhaPrazo).toContainText(br(prazoFatal));
    await expect(page.getByLabel('Em dia')).toBeVisible();

    // Limpeza.
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
    await request.delete(`/api/v1/tabelas/compromissos-prazos/${compromisso.id}`, h);
  });
});
