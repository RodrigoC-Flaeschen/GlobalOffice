import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 5 (parte 2): tarefas vinculadas e pré-participantes.
 * Cria pela API um processo com número CNJ, um fluxo de tarefas e participantes de uma
 * publicação (marca única), faz o fluxo pela tela e apaga tudo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `PT${Date.now().toString(36).slice(-6)}`;

/** Número CNJ válido e aleatório (dígito verificador módulo 97). */
const numeroCnj = () => {
  const n = String(Math.floor(Math.random() * 9_000_000) + 1_000_000);
  const resto = '2026' + '8' + '26' + '0100';
  const dv = String(98n - (BigInt(n + resto + '00') % 97n)).padStart(2, '0');
  return `${n}-${dv}.2026.8.26.0100`;
};

test.describe('Jurídico: tarefas vinculadas e pré-participantes', () => {
  test('texto na publicação e no andamento cria tarefas; participantes viram cadastro ou são descartados', async ({ page, request }) => {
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
    const fluxo = await criar('/api/v1/administrativo/fluxos-tarefas', {
      titulo: `Fluxo ${marca}`,
      tarefasVinculadas: [{ tarefa: `Responder ${marca}`, prazoFinal: '10' }],
    });

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Tarefas vinculadas à publicação.
    const palavra = `Recurso${marca}`;
    await page.goto('/juridico/diarios/tarefas');
    await expect(page.getByRole('heading', { name: 'Tarefas Vinculadas à Publicação' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo' }).click();
    const janela = page.getByRole('dialog');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Informe o texto a procurar.')).toBeVisible();
    // A fonte já vem marcada com a da tela (publicações).
    await expect(janela.getByRole('radio', { name: 'Publicações nos Diários' })).toBeChecked();
    await janela.getByLabel(/^Texto a procurar/).fill(palavra);
    await janela.getByLabel('Fluxo de tarefas').selectOption({ label: `Fluxo ${marca}` });
    await janela.getByLabel(/Só conteúdo exato/).check();
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Tarefa vinculada incluída.')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: palavra })).toContainText('Só conteúdo exato');

    // O menu Processual mostra as regras das duas fontes, com a fonte de cada uma.
    await page.goto('/juridico/tarefas-processo');
    await expect(page.getByRole('heading', { name: 'Tarefas Vinculadas ao Processo' })).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: palavra })).toContainText('Publicações nos Diários');
    await page.getByRole('button', { name: 'Novo' }).click();
    await expect(page.getByRole('dialog').getByRole('radio', { name: 'Andamentos dos processos' })).toBeChecked();
    await page.getByRole('dialog').getByLabel(/^Texto a procurar/).fill(`Agravo ${marca}`);
    await page.getByRole('dialog').getByLabel('Fluxo de tarefas').selectOption({ label: `Fluxo ${marca}` });
    await page.getByRole('dialog').getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Tarefa vinculada incluída.')).toBeVisible();

    // A publicação com o texto cria a tarefa e registra no histórico.
    const pub = await criar('/api/v1/juridico/publicacoes', {
      dataPublicacao: '2026-12-15',
      numeroProcesso: numero,
      orgao: `Órgão ${marca}`,
      conteudo: `Intime-se para contrarrazões ao ${palavra} interposto.`,
    });
    await page.goto(`/juridico/diarios/gestor?busca=${marca}`);
    await page.locator('tbody tr', { hasText: `Órgão ${marca}` }).getByRole('button', { name: /^Ver publicação/ }).click();
    const publicacao = page.getByRole('dialog');
    await publicacao.getByRole('tab', { name: /Ocorrências/ }).click();
    await expect(publicacao).toContainText('Tarefas criadas pelo fluxo');
    await expect(publicacao).toContainText(`Fluxo ${marca}: 1 tarefa`);
    await publicacao.getByRole('button', { name: 'Fechar' }).click();

    // O andamento com o texto também cria.
    await page.goto(`/juridico/andamentos?processoId=${processo.id}`);
    await page.getByRole('button', { name: 'Novo' }).click();
    await page.getByLabel('Andamento', { exact: true }).fill(`Interposto agravo ${marca}`);
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Andamento incluído. 1 tarefa criada.')).toBeVisible();

    // Pré-participantes da publicação.
    const novo = (nome: string, tipo: string) =>
      criar('/api/v1/juridico/pre-participantes', { nome, tipo, publicacaoId: pub.id });
    await novo(`Banco Contrário ${marca}`, 'Requerido');
    await novo(`Cliente ${marca}`, 'Requerente');
    await novo(`Ilegível ${marca}`, 'Terceiro');

    await page.goto(`/juridico/pre-participantes?busca=${marca}`);
    await expect(page.getByRole('heading', { name: 'Pré-participantes' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(3);

    // Cadastro novo como parte contrária: entra no processo.
    await page.getByRole('button', { name: `Cadastrar Banco Contrário ${marca}` }).click();
    const cad = page.getByRole('dialog');
    await cad.getByLabel('Parte contrária').check();
    await cad.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText(`Banco Contrário ${marca} cadastrado como parte contrária.`)).toBeVisible();

    // Vínculo com o cliente que já existe.
    await page.getByRole('button', { name: `Cadastrar Cliente ${marca}` }).click();
    await cad.getByLabel('Vincular a um cadastro que já existe').check();
    await cad.getByRole('button', { name: 'Gravar' }).click();
    await expect(cad.getByText('Escolha o cliente já cadastrado.')).toBeVisible();
    const campo = cad.getByRole('combobox', { name: 'Cliente já cadastrado', exact: true });
    await campo.fill(`Cliente ${marca}`);
    await page.getByRole('option', { name: `Cliente ${marca}` }).click();
    await cad.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText(`Cliente ${marca} vinculado como cliente.`)).toBeVisible();

    // Descartar.
    await page.getByRole('button', { name: `Descartar Ilegível ${marca}` }).click();
    await page.getByRole('button', { name: 'Descartar', exact: true }).click();
    await expect(page.getByText('Participante descartado.')).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(0);
    await page.getByLabel('Cadastrados').click();
    await expect(page.getByLabel('Cadastrados')).toBeChecked();
    await expect(page.locator('tbody tr', { hasText: `Banco Contrário ${marca}` })).toContainText('Cadastrado: parte contrária');

    const partes = await request.get(`/api/v1/juridico/processos/${processo.id}`, h);
    const nomes = ((await partes.json()).data.partes as { pessoa: { nome: string } }[]).map((p) => p.pessoa.nome);
    expect(nomes).toContain(`Banco Contrário ${marca}`);

    // Limpeza.
    const tarefas = await request.get('/api/v1/administrativo/tarefas', h);
    for (const t of (await tarefas.json()).data as { id: number; tipoTarefa: string | null }[]) {
      if (t.tipoTarefa === `Responder ${marca}`) await request.delete(`/api/v1/administrativo/tarefas/${t.id}`, h);
    }
    for (const url of ['/api/v1/juridico/diarios/tarefas', '/api/v1/juridico/tarefas-processo']) {
      const regras = await request.get(url, h);
      for (const r of (await regras.json()).data as { id: number; texto: string }[]) {
        if (r.texto.includes(marca)) await request.delete(`${url}/${r.id}`, h);
      }
    }
    await request.delete(`/api/v1/juridico/publicacoes/${pub.id}`, h);
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
    await request.delete(`/api/v1/administrativo/fluxos-tarefas/${fluxo.id}`, h);
  });
});
