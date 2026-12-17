import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, marcarNaoSouRobo, RECAPTCHA_TOKEN_TESTE, tokenDaApi } from './helpers';
import { CLIENTES, SENHA } from './dados-teste';

/**
 * Permissões do perfil de acesso (Jurídico, Financeiro e Tabelas).
 * O gerente da Advocacia Demo cria um perfil que só consulta processos e que pode
 * incluir foros (sem alterar nem excluir) e um usuário com esse perfil. Pela tela, o
 * usuário não vê Novo em Processos, vê Novo em Foros, não vê Excluir e a janela do foro
 * abre sem o botão Gravar. A API recusa a exclusão mesmo assim. Na tabela de Áreas,
 * que o perfil só consulta, não aparecem o campo de incluir nem Alterar e Excluir.
 */
const marca = `PP${Date.now().toString(36)}`;
const LOGIN = 'consulta-juridico';
const PERFIL = 'Jurídico só consulta (teste)';

test.describe('Permissões do perfil', () => {
  test('esconde incluir, alterar e excluir conforme o perfil', async ({ page, request }) => {
    const gerente = { headers: auth(await tokenDaApi(request, 'juridico')) };
    const corpo = async (r: Awaited<ReturnType<typeof request.get>>) => {
      expect(r.ok(), await r.text()).toBeTruthy();
      const b = await r.json();
      return b.data ?? b;
    };
    const lista = <T,>(b: unknown): T[] => (Array.isArray(b) ? b : (b as { items?: T[]; data?: T[] }).items ?? (b as { data?: T[] }).data ?? []);

    // Perfil e usuário (criados uma vez; as permissões são regravadas a cada execução).
    let perfil = lista<{ id: number; nome: string }>(await corpo(await request.get('/api/v1/profiles', gerente))).find((p) => p.nome === PERFIL);
    if (!perfil) perfil = await corpo(await request.post('/api/v1/profiles', { ...gerente, data: { nome: PERFIL, descricao: 'Teste de permissões do Jurídico' } }));
    const ver = (moduleCode: string, canCreate = false) => ({ moduleCode, canView: true, canCreate, canEdit: false, canDelete: false });
    await corpo(await request.put(`/api/v1/profiles/${perfil!.id}/permissions`, {
      ...gerente, data: { permissions: [ver('processos-cadastro'), ver('foros-cadastro', true), ver('areas')] },
    }));
    const usuarios = lista<{ login: string }>(await corpo(await request.get('/api/v1/users?limit=100', gerente)));
    if (!usuarios.some((u) => u.login === LOGIN)) {
      await corpo(await request.post('/api/v1/users', { ...gerente, data: { nome: 'Consulta Jurídico (teste)', login: LOGIN, senha: SENHA, tipo: 'operador', perfilId: perfil!.id } }));
    }

    const nome = `Foro ${marca}`;
    const foro = await corpo(await request.post('/api/v1/juridico/foros', { ...gerente, data: { descricao: nome, uf: 'SP' } }));

    // A API confere o perfil: o usuário não exclui o foro.
    const cnpj = CLIENTES.juridico.cnpj.replace(/\D/g, '');
    const login = await request.post('/api/v1/auth/login', { data: { cnpj, login: LOGIN, password: SENHA, recaptchaToken: RECAPTCHA_TOKEN_TESTE } });
    expect(login.status()).toBe(200);
    const lb = await login.json();
    const usuario = { headers: auth((lb.data ?? lb).accessToken) };
    expect((await request.delete(`/api/v1/juridico/foros/${foro.id}`, usuario)).status()).toBe(403);

    // Pela tela.
    await page.goto('/login');
    const form = page.locator('form', { has: page.getByPlaceholder('CNPJ da Empresa') });
    await form.getByPlaceholder('CNPJ da Empresa').fill(CLIENTES.juridico.cnpj);
    await form.getByPlaceholder('Usuário').fill(LOGIN);
    await form.getByPlaceholder('Senha').fill(SENHA);
    await marcarNaoSouRobo(page);
    await form.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/juridico/processos/cadastro');
    await expect(page.getByRole('heading', { name: 'Cadastro de Processos' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo' })).toHaveCount(0);

    await page.goto(`/juridico/foros/cadastro?busca=${encodeURIComponent(nome)}`);
    const linha = page.locator('tbody tr', { hasText: nome });
    await expect(linha).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo' })).toBeVisible();
    await expect(linha.getByRole('button', { name: `Excluir ${nome}` })).toHaveCount(0);
    await page.screenshot({ path: 'test-results/permissoes-foros-lista.png' });

    await linha.getByRole('button', { name: `Editar ${nome}` }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByLabel('Descrição')).toHaveValue(nome);
    await expect(janela.getByRole('button', { name: 'Gravar' })).toHaveCount(0);
    await page.screenshot({ path: 'test-results/permissoes-foros-janela.png' });
    await janela.getByRole('button', { name: 'Cancelar' }).click();

    // Incluir está liberado: a janela de novo foro tem Gravar.
    await page.getByRole('button', { name: 'Novo' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Gravar' })).toBeVisible();

    expect((await request.delete(`/api/v1/juridico/foros/${foro.id}`, gerente)).ok()).toBeTruthy();

    // Tabela auxiliar (Áreas): só consulta.
    const area = await corpo(await request.post('/api/v1/tabelas/areas', { ...gerente, data: { descricao: `Área ${marca}` } }));
    expect((await request.post('/api/v1/tabelas/areas', { ...usuario, data: { descricao: `Área 2 ${marca}` } })).status()).toBe(403);
    await page.goto(`/tabelas/areas?busca=${encodeURIComponent(`Área ${marca}`)}`);
    const linhaArea = page.locator('tbody tr', { hasText: `Área ${marca}` });
    await expect(linhaArea).toBeVisible();
    await expect(page.locator('#simple-table-crud-campo')).toHaveCount(0);
    await expect(linhaArea.getByRole('button')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/permissoes-tabela-areas.png' });
    expect((await request.delete(`/api/v1/tabelas/areas/${area.id}`, gerente)).ok()).toBeTruthy();
  });

  test('Financeiro: o operador de demonstração inclui receitas, mas não altera nem exclui', async ({ page, request }) => {
    // Perfil "Operador Financeiro (demo)": Lançamento de receitas com Visualizar e Incluir.
    const operador = { headers: auth(await tokenDaApi(request, 'operador')) };
    expect((await request.post('/api/v1/financeiro/config/modelos-notas', { ...operador, data: { nome: 'x' } })).status()).toBe(403);

    await loginPelaTela(page, 'operador');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/financeiro/receitas/lancamento');
    await expect(page.getByRole('button', { name: 'Nova NFe' })).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await expect(page.locator('tbody button[title="Excluir"]')).toHaveCount(0);
    await expect(page.locator('tbody button[title="Quitar"]')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/permissoes-receitas.png' });
  });
});
