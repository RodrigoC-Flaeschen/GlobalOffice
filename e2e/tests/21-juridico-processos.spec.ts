import { test, expect, type Page } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 2: cadastro de processos.
 * Cria pela API o que o processo precisa (cliente, parte contrária, advogado, foro e regra
 * de pasta) com uma marca única, faz o fluxo pela tela e apaga o que criou no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const prefixo = `T${Date.now().toString(36).slice(-6)}-`;
// Número único a cada execução, para não colidir com sobras de uma execução que falhou.
const numero = `${String(Date.now() % 10_000_000).padStart(7, '0')}-22.2026.8.26.0100`;

test.describe('Jurídico: cadastro de processos', () => {
  test('cadastra processo com pasta automática, partes, advogado e valores', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const cliente = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Cliente ${marca}` });
    const adverso = await criar('/api/v1/pessoas', { tipo: 'pj', nome: `Empresa ${marca}` });
    const advogado = await criar('/api/v1/cadastros/advogados', { nome: `Advogada ${marca}`, oab: 'SP999' });
    const foro = await criar('/api/v1/juridico/foros', { descricao: `Vara ${marca}`, uf: 'SP' });
    const regra = await criar('/api/v1/juridico/pastas-automaticas', { prefixo, contador: 0, tamanho: 3, padrao: true });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/processos/cadastro');
    await expect(page.getByRole('heading', { name: 'Cadastro de Processos' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo' }).first().click();
    await expect(page.getByRole('heading', { name: 'Novo processo' })).toBeVisible();

    // Abas de partes, advogados e valores só abrem depois de gravar.
    await expect(page.getByRole('tab', { name: 'Parte Cliente' })).toBeDisabled();
    await page.getByLabel('Nº do processo').fill(numero);
    await escolher(page, 'Foro', `Vara ${marca}`);
    await page.getByRole('button', { name: 'Confirmar operação' }).click();
    await expect(page.getByText(`Processo cadastrado na pasta ${prefixo}001`)).toBeVisible();
    await expect(page.getByRole('heading', { name: `Processo ${prefixo}001` })).toBeVisible();

    // Parte Cliente (a aba abre sozinha depois de gravar).
    await expect(page.getByRole('tab', { name: 'Parte Cliente' })).toHaveAttribute('aria-selected', 'true');
    await escolher(page, 'Cliente', `Cliente ${marca}`);
    await page.getByLabel('Valor da causa (R$)').fill('150000');
    await page.getByRole('button', { name: 'Incluir novo' }).click();
    await expect(page.getByText('Participante incluído.')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: `Cliente ${marca}` })).toContainText('Principal');

    await page.getByRole('tab', { name: 'Parte Contrária' }).click();
    await escolher(page, 'Parte contrária', `Empresa ${marca}`);
    await page.getByRole('button', { name: 'Incluir novo' }).click();
    await expect(page.locator('tbody tr', { hasText: `Empresa ${marca}` })).toContainText('Jurídica');

    await page.getByRole('tab', { name: 'Advogados' }).click();
    await escolher(page, 'Advogado', `Advogada ${marca}`);
    await page.getByLabel('Classificação').selectOption('revisor');
    await page.getByRole('button', { name: 'Incluir novo' }).click();
    await expect(page.locator('tbody tr', { hasText: `Advogada ${marca}` })).toContainText('Revisor');

    await page.getByRole('tab', { name: 'Valores do processo' }).click();
    await page.getByLabel('Valor da causa (R$)').fill('123456789');
    await page.getByRole('button', { name: 'Salvar valores' }).click();
    await expect(page.getByText('Valores salvos.')).toBeVisible();
    await expect(page.getByLabel('Valor da causa (R$)')).toHaveValue('1.234.567,89');

    // Lista: pasta, número com máscara, cliente e parte adversa principais.
    await page.goto(`/juridico/processos/cadastro?busca=${marca}`);
    const linha = page.locator('tbody tr', { hasText: `${prefixo}001` });
    await expect(linha).toContainText(numero);
    await expect(linha).toContainText(`Cliente ${marca}`);
    await expect(linha).toContainText(`Empresa ${marca}`);
    await expect(linha).toContainText(`Vara ${marca}`);

    // Encerrar tira dos ativos; o filtro "Encerrados" mostra.
    await linha.getByRole('button', { name: /^Encerrar processo/ }).click();
    await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
    await expect(page.getByText('Processo encerrado.')).toBeVisible();
    await expect(linha).toHaveCount(0);
    await page.getByLabel('Encerrados').click();
    await expect(page.getByLabel('Encerrados')).toBeChecked();
    await expect(linha).toContainText('Encerrado');

    // Limpeza (o processo é excluído pela tela; o resto pela API).
    await linha.getByRole('button', { name: /^Reabrir processo/ }).click();
    await page.getByRole('button', { name: 'Reabrir', exact: true }).click();
    await page.getByLabel('Ativos').click();
    await expect(page.getByLabel('Ativos')).toBeChecked();
    await linha.getByRole('button', { name: /^Excluir processo/ }).click();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.getByText('Processo excluído.')).toBeVisible();
    await request.delete(`/api/v1/juridico/pastas-automaticas/${regra.id}`, h);
    await request.delete(`/api/v1/juridico/foros/${foro.id}`, h);
    void cliente; void adverso; void advogado;
  });

  test('Novo abre o cadastro numa janela sobre a lista, com todos os campos visíveis', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const url = '/api/v1/juridico/processos/config-campos';
    const campos = (await (await request.get(url, { headers: auth(token) })).json()).data as { campo: string }[];
    // Mesmo com um campo escondido na configuração, a tela mostra todos por enquanto.
    await request.put(url, {
      headers: auth(token),
      data: { campos: campos.map((c) => ({ campo: c.campo, rotulo: null, visivel: c.campo !== 'relator' })) },
    });
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/processos/cadastro');
    await page.getByRole('button', { name: 'Novo' }).click();
    const janela = page.getByRole('dialog', { name: 'Novo processo' });
    await expect(janela).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cadastro de Processos' })).toBeVisible();
    await expect(janela.getByLabel('Relator', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Configurar campos' })).toHaveCount(0);
    await janela.getByRole('button', { name: 'Fechar' }).first().click();
    await expect(janela).toHaveCount(0);

    // A Consulta não tem Novo.
    await page.goto('/juridico/processos/consulta');
    await expect(page.getByRole('heading', { name: 'Consulta Processos' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo' })).toHaveCount(0);

    await request.put(url, {
      headers: auth(token),
      data: { campos: campos.map((c) => ({ campo: c.campo, rotulo: null, visivel: true })) },
    });
  });
});

/** Digita no campo de procura e escolhe a sugestão. */
async function escolher(page: Page, rotulo: string, texto: string) {
  const campo = page.getByRole('combobox', { name: rotulo, exact: true });
  await campo.fill(texto); // o nome inteiro: com muitos cadastros parecidos, a sugestão certa aparece
  await page.getByRole('option', { name: texto }).click();
  await expect(campo).toHaveValue(texto);
}
