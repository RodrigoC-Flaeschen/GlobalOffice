import { test, expect, type Route } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Etapa G (Comunicação): Global Chat no topo (respostas simuladas: as regras estão no
 * teste de integração), quadro societário em Empresas (API real) e o link da reunião
 * virtual na agenda, com o botão "Criar no ZOOM" (ZOOM simulado).
 */
const json = (route: Route, status: number, corpo: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: status < 400, data: corpo, message: (corpo as { message?: string })?.message }) });

const BIA = '11111111-1111-4111-8111-111111111111';

test('Global Chat: mostra as não lidas, abre a conversa e envia mensagem', async ({ page }) => {
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  const enviadas: string[] = [];
  await page.route('**/api/v1/chat/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/chat/nao-lidas')) return json(route, 200, { naoLidas: enviadas.length ? 0 : 2 });
    if (url.pathname.endsWith('/chat/contatos'))
      return json(route, 200, [{ id: BIA, nome: 'Bia Lima', naoLidas: 2, ultimaEm: new Date().toISOString() }]);
    if (route.request().method() === 'POST') {
      const { texto } = route.request().postDataJSON() as { texto: string };
      enviadas.push(texto);
      return json(route, 201, { id: 3, deId: 'eu', paraId: BIA, texto, createdAt: new Date().toISOString() });
    }
    return json(route, 200, {
      mensagens: [
        { id: 1, deId: BIA, paraId: 'eu', texto: 'Bom dia!', createdAt: new Date().toISOString() },
        { id: 2, deId: BIA, paraId: 'eu', texto: 'Pode revisar o contrato?', createdAt: new Date().toISOString() },
      ],
      temMais: false,
    });
  });
  await page.reload();

  const botao = page.getByRole('button', { name: 'Global Chat: 2 mensagens não lidas' });
  await expect(botao).toBeVisible();
  await botao.click();
  const chat = page.getByRole('dialog', { name: 'Global Chat' });
  await chat.getByRole('button', { name: /Bia Lima/ }).click();
  await expect(chat).toContainText('Pode revisar o contrato?');

  await chat.getByLabel('Mensagem').fill('Claro, já vejo.');
  await chat.getByLabel('Mensagem').press('Enter');
  await expect(chat).toContainText('Claro, já vejo.');
  expect(enviadas).toEqual(['Claro, já vejo.']);
});

test('Empresas: quadro societário com e-mail das publicações do DJEN', async ({ page, request }) => {
  // Empresa própria do teste, removida no fim (o sócio sai junto).
  const token = await tokenDaApi(request, 'completo');
  const lista = await (await request.get('/api/v1/empresas', { headers: auth(token) })).json();
  for (const e of lista.data ?? lista)
    if (e.razaoSocial === 'Empresa do Teste de Sócios') await request.delete(`/api/v1/empresas/${e.id}`, { headers: auth(token) });
  const criada = await (
    await request.post('/api/v1/empresas', { headers: auth(token), data: { razaoSocial: 'Empresa do Teste de Sócios' } })
  ).json();
  const empresa = (criada.data ?? criada) as { id: number; razaoSocial: string };

  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/cadastros/empresas');
  await page.getByRole('row').filter({ hasText: empresa.razaoSocial }).getByRole('button', { name: 'Quadro societário e e-mail do DJEN' }).click();
  const janela = page.getByRole('dialog').filter({ hasText: 'Quadro societário' });
  await janela.getByRole('button', { name: 'Incluir sócio' }).click();
  await janela.getByLabel('Sócio *').fill('Sócia do Teste');
  await janela.getByLabel('Buscar no DJEN').check();
  await janela.getByRole('button', { name: 'Gravar sócio' }).click();
  await expect(janela.getByRole('alert')).toContainText('informe o e-mail');

  await janela.getByLabel('CPF').fill('52998224725');
  await janela.getByLabel('E-mail das publicações').fill('socia@teste.com.br');
  await janela.getByRole('button', { name: 'Gravar sócio' }).click();
  const linha = janela.getByRole('row').filter({ hasText: 'Sócia do Teste' });
  await expect(linha).toContainText('529.982.247-25');
  await expect(linha).toContainText('socia@teste.com.br');
  await linha.getByRole('button', { name: 'Remover Sócia do Teste' }).click();
  await expect(linha).toHaveCount(0);
  await request.delete(`/api/v1/empresas/${empresa.id}`, { headers: auth(token) });
});

test('Agenda: compromisso virtual recebe o link criado no ZOOM', async ({ page }) => {
  await loginPelaTela(page, 'completo');
  await expect(page).toHaveURL(/\/dashboard/);
  const pedidos: Record<string, unknown>[] = [];
  await page.route('**/api/v1/administrativo/zoom/reuniao', (route) => {
    pedidos.push(route.request().postDataJSON() as Record<string, unknown>);
    return json(route, 201, { id: 987, link: 'https://us02web.zoom.us/j/987' });
  });

  await page.goto('/administrativo/agenda-geral');
  await page.getByRole('button', { name: 'Novo' }).first().click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Virtual').check();
  await janela.getByRole('button', { name: 'Criar no ZOOM' }).click();
  await expect(janela.getByRole('alert')).toHaveText('Preencha a data e a hora de início antes de criar a reunião.');

  await janela.getByLabel('Data', { exact: true }).fill('2026-12-21');
  await janela.getByLabel('Hora Início').fill('14:00');
  await janela.getByLabel('Link da reunião').fill('javascript:alert(1)');
  await expect(janela.getByText('Use o endereço completo, começando com https://')).toBeVisible();
  await janela.getByRole('button', { name: 'Criar no ZOOM' }).click();
  await expect(janela.getByLabel('Link da reunião')).toHaveValue('https://us02web.zoom.us/j/987');
  await expect(janela.getByRole('link', { name: 'Abrir a reunião' })).toHaveAttribute('href', 'https://us02web.zoom.us/j/987');
  expect(pedidos[0]).toMatchObject({ data: '2026-12-21', horaInicio: '14:00' });
});
