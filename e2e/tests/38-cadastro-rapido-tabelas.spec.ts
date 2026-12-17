import { test, expect, type APIRequestContext } from '@playwright/test';
import { auth, loginPelaTela, marcarNaoSouRobo, RECAPTCHA_TOKEN_TESTE, tokenDaApi } from './helpers';
import { CLIENTES, SENHA } from './dados-teste';

/**
 * Botão "+" ao lado das listas de tabelas auxiliares (o mesmo do Jurídico), agora também
 * no Financeiro, no Administrativo e nos Cadastros: cadastra o item na hora, sem sair da
 * tela, e o item já fica escolhido. O Enter na janelinha grava só o item, não a tela de trás.
 * O "+" só aparece para quem pode incluir na tabela; a API recusa os demais.
 * Os itens criados levam uma marca única e são excluídos no fim.
 */
const marca = () => `E2E ${Date.now().toString(36)}`;

async function excluirItem(request: APIRequestContext, token: string, tipo: string, descricao: string) {
  const r = await request.get(`/api/v1/tabelas/${tipo}`, { headers: auth(token) });
  const b = await r.json();
  const itens = (Array.isArray(b) ? b : b.data ?? []) as { id: number; descricao: string }[];
  for (const i of itens.filter((x) => x.descricao === descricao)) {
    await request.delete(`/api/v1/tabelas/${tipo}/${i.id}`, { headers: auth(token) });
  }
}

test.describe('Cadastro rápido nas listas (botão +)', () => {
  test('Financeiro: histórico padrão cadastrado na janela da taxa já fica escolhido', async ({ page, request }) => {
    const nome = `Histórico ${marca()}`;
    await loginPelaTela(page, 'financeiro');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/cadastros/taxas');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const taxa = page.getByRole('dialog', { name: /Nova Taxa/i });
    await expect(taxa).toBeVisible();

    await taxa.getByRole('button', { name: 'Cadastrar histórico padrão' }).click();
    const rapido = page.getByRole('dialog', { name: 'Cadastrar histórico padrão' });
    await expect(rapido).toBeVisible();
    // Sem descrição, avisa e não grava.
    await rapido.getByRole('button', { name: 'Gravar' }).click();
    await expect(rapido.getByText('Informe a descrição.')).toBeVisible();

    // Enter grava o item, sem gravar a taxa (que ainda está sem nome).
    await rapido.getByLabel('Descrição').fill(nome);
    await rapido.getByLabel('Descrição').press('Enter');
    await expect(rapido).toHaveCount(0);
    await expect(taxa).toBeVisible();
    await expect(taxa.getByLabel('Histórico Padrão', { exact: true })).toHaveValue(nome);

    await page.keyboard.press('Escape');
    await excluirItem(request, await tokenDaApi(request, 'financeiro'), 'historico-padrao', nome);
  });

  test('Administrativo: tipo de tarefa cadastrado na janela da tarefa já fica escolhido', async ({ page, request }) => {
    const nome = `Tipo ${marca()}`;
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/administrativo/controladoria/tarefas');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const tarefa = page.getByRole('dialog', { name: /Nova Tarefa/i });
    await expect(tarefa).toBeVisible();

    await tarefa.getByRole('button', { name: 'Cadastrar tipo de tarefa' }).click();
    const rapido = page.getByRole('dialog', { name: 'Cadastrar tipo de tarefa' });
    await rapido.getByLabel('Descrição').fill(nome);
    await rapido.getByRole('button', { name: 'Gravar' }).click();
    await expect(rapido).toHaveCount(0);
    await expect(tarefa.getByLabel('Tipo de Tarefa', { exact: true })).toHaveValue(nome);

    await page.keyboard.press('Escape');
    await excluirItem(request, await tokenDaApi(request, 'juridico'), 'tipos-tarefa', nome);
  });

  test('Financeiro: centro de custos cadastrado no lançamento de receita já fica escolhido', async ({ page, request }) => {
    const nome = `Centro ${marca()}`;
    await loginPelaTela(page, 'financeiro');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/financeiro/receitas/lancamento');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const receita = page.getByRole('dialog').first();
    await receita.getByRole('button', { name: 'Cadastrar centro de custos' }).click();
    const rapido = page.getByRole('dialog', { name: 'Cadastrar centro de custos' });
    await rapido.getByLabel('Descrição').fill(nome);
    await rapido.getByRole('button', { name: 'Gravar' }).click();
    await expect(rapido).toHaveCount(0);
    await expect(receita.getByLabel('Centro de custos', { exact: true }).locator('option:checked')).toHaveText(nome);

    await page.keyboard.press('Escape');
    await excluirItem(request, await tokenDaApi(request, 'financeiro'), 'centros-custos', nome);
  });

  test('Jurídico: o "+" da janela do processo continua funcionando', async ({ page, request }) => {
    const nome = `Ação ${marca()}`;
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/juridico/processos/cadastro');
    await page.getByRole('button', { name: 'Novo' }).first().click();
    await expect(page.getByRole('heading', { name: 'Novo processo' })).toBeVisible();
    await page.getByRole('button', { name: 'Cadastrar ação' }).click();
    const rapido = page.getByRole('dialog', { name: 'Cadastrar ação' });
    await rapido.getByLabel('Descrição').fill(nome);
    await rapido.getByLabel('Descrição').press('Enter');
    await expect(rapido).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Novo processo' })).toBeVisible();
    await expect(page.getByLabel('Ação', { exact: true }).locator('option:checked')).toHaveText(nome);

    await page.keyboard.press('Escape');
    await excluirItem(request, await tokenDaApi(request, 'juridico'), 'tipos-acao', nome);
  });

  test('perfil que só consulta a tabela não vê o "+" e a API recusa a inclusão', async ({ page, request }) => {
    const PERFIL = 'Tarefas sem incluir tabelas (teste)';
    const LOGIN = 'tarefas-sem-tabela';
    const gerente = { headers: auth(await tokenDaApi(request, 'juridico')) };
    const corpo = async (r: Awaited<ReturnType<typeof request.get>>) => {
      expect(r.ok(), await r.text()).toBeTruthy();
      const b = await r.json();
      return b.data ?? b;
    };
    const lista = <T,>(b: unknown): T[] => (Array.isArray(b) ? b : (b as { items?: T[]; data?: T[] }).items ?? (b as { data?: T[] }).data ?? []);

    // Perfil que registra tarefas, mas só consulta a tabela de Tipos de Tarefa.
    let perfil = lista<{ id: number; nome: string }>(await corpo(await request.get('/api/v1/profiles', gerente))).find((p) => p.nome === PERFIL);
    if (!perfil) perfil = await corpo(await request.post('/api/v1/profiles', { ...gerente, data: { nome: PERFIL, descricao: 'Teste do botão + nas listas' } }));
    await corpo(await request.put(`/api/v1/profiles/${perfil!.id}/permissions`, {
      ...gerente,
      data: { permissions: [
        { moduleCode: 'registro-tarefas', canView: true, canCreate: true, canEdit: true, canDelete: false },
        { moduleCode: 'tipos-tarefa', canView: true, canCreate: false, canEdit: false, canDelete: false },
      ] },
    }));
    const usuarios = lista<{ login: string }>(await corpo(await request.get('/api/v1/users?limit=100', gerente)));
    if (!usuarios.some((u) => u.login === LOGIN)) {
      await corpo(await request.post('/api/v1/users', { ...gerente, data: { nome: 'Tarefas sem tabela (teste)', login: LOGIN, senha: SENHA, tipo: 'operador', perfilId: perfil!.id } }));
    }

    // A API recusa a inclusão na tabela.
    const cnpj = CLIENTES.juridico.cnpj.replace(/\D/g, '');
    const login = await request.post('/api/v1/auth/login', { data: { cnpj, login: LOGIN, password: SENHA, recaptchaToken: RECAPTCHA_TOKEN_TESTE } });
    expect(login.status()).toBe(200);
    const lb = await login.json();
    const usuario = { headers: auth((lb.data ?? lb).accessToken) };
    expect((await request.post('/api/v1/tabelas/tipos-tarefa', { ...usuario, data: { descricao: `Recusado ${marca()}` } })).status()).toBe(403);

    // Pela tela: a lista aparece, o "+" não.
    await page.goto('/login');
    const form = page.locator('form', { has: page.getByPlaceholder('CNPJ da Empresa') });
    await form.getByPlaceholder('CNPJ da Empresa').fill(CLIENTES.juridico.cnpj);
    await form.getByPlaceholder('Usuário').fill(LOGIN);
    await form.getByPlaceholder('Senha').fill(SENHA);
    await marcarNaoSouRobo(page);
    await form.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/administrativo/controladoria/tarefas');
    await page.getByRole('button', { name: /^Novo/ }).first().click();
    const tarefa = page.getByRole('dialog', { name: /Nova Tarefa/i });
    await expect(tarefa.getByLabel('Tipo de Tarefa', { exact: true })).toBeVisible();
    await expect(tarefa.getByRole('button', { name: 'Cadastrar tipo de tarefa' })).toHaveCount(0);
  });
});
