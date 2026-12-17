import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa D da comparação com o sistema antigo: CRM (Administrativo, módulo exclusivo).
 * Funil com indicadores, mover lead, marcar como perdido, cadastrar lead, enviar
 * mensagem para uma coluna e mensagens padrão. As respostas da API são simuladas no
 * navegador (page.route): o cliente de demonstração não tem o CRM ligado.
 */
const json = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data: corpo }) });

const ESTAGIOS = [
  { id: 1, nome: 'Novo', cor: '#64748b', ordem: 1, ativo: true, fechamento: null, leads: 1 },
  { id: 2, nome: 'Em contato', cor: '#0ea5e9', ordem: 2, ativo: true, fechamento: null, leads: 1 },
  { id: 7, nome: 'Contratado', cor: '#16a34a', ordem: 3, ativo: true, fechamento: 'contratado', leads: 0 },
  { id: 8, nome: 'Perdido', cor: '#dc2626', ordem: 4, ativo: true, fechamento: 'perdido', leads: 0 },
];

const lead = (id: number, nome: string, estagioId: number, extra: Record<string, unknown> = {}) => ({
  id, nome, tipo: 'pf', celular: '(51) 99999-0000', email: null, origem: 'Site', areaInteresse: 'Trabalhista',
  valorEstimado: 3000, responsavelId: null, responsavel: 'Gerente', estagioId, fechamento: null,
  proximoContato: null, proximaAcao: null, motivoPerda: null, pessoaId: null, createdAt: '2026-12-01T10:00:00Z',
  ...extra,
});

test.describe('CRM', () => {
  test.beforeEach(async ({ page }) => {
    // O CRM é módulo exclusivo: o menu simulado traz as telas dele, com permissão total.
    const permissions = { canView: true, canCreate: true, canEdit: true, canDelete: true };
    await page.route('**/api/v1/me/menu', async (route) => {
      const res = await route.fetch();
      const corpo = await res.json();
      const menu = corpo.data ?? corpo;
      const grupo = menu.items.find((i: { children?: unknown[] }) => Array.isArray(i.children));
      grupo.children.push(
        { key: 'crm-leads', label: 'Leads e CRM', path: '/administrativo/crm/leads', permissions },
        { key: 'crm-redes', label: 'Redes Sociais', path: '/administrativo/crm/redes-sociais', permissions },
        { key: 'crm-mensagens', label: 'Mensagens Padrão', path: '/administrativo/crm/mensagens', permissions },
      );
      await route.fulfill({ response: res, json: corpo });
    });
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.route('**/api/v1/crm/estagios', (route) => json(route, ESTAGIOS));
    await page.route('**/api/v1/crm/indicadores', (route) =>
      json(route, { emAndamento: 2, novosNoMes: 2, contratadosNoMes: 1, convertidosNoMes: 1, perdidosNoMes: 1, conversao: 50, contatosVencidos: 1, contatosHoje: 0 }),
    );
    await page.route('**/api/v1/crm/mensagens', (route) =>
      route.request().method() === 'GET'
        ? json(route, [{ id: 1, titulo: 'Boas-vindas', texto: 'Olá {primeiro_nome}!', assinatura: 'Equipe' }])
        : route.fallback(),
    );
  });

  test('Funil: indicadores, mover lead e marcar como perdido com motivo', async ({ page }) => {
    let movido: unknown = null;
    let perda: unknown = null;
    await page.route('**/api/v1/crm/leads?**', (route) =>
      json(route, [
        lead(10, 'Maria Lead', 1, { proximoContato: '2020-01-01', proximaAcao: 'Ligar' }),
        lead(11, 'João Lead', 2),
      ]),
    );
    await page.route('**/api/v1/crm/leads/10/estagio', (route) => {
      movido = route.request().postDataJSON();
      return json(route, {});
    });
    await page.route('**/api/v1/crm/leads/11', (route) =>
      json(route, { ...lead(11, 'João Lead', 2), cpfCnpj: null, indicadoPor: null, necessidade: null, observacaoPerda: null, fechadoEm: null, historico: [] }),
    );
    await page.route('**/api/v1/crm/leads/11/perder', (route) => {
      perda = route.request().postDataJSON();
      return json(route, {}, 201);
    });

    await page.goto('/administrativo/crm/leads');
    await expect(page.getByRole('heading', { name: 'Leads e CRM' })).toBeVisible();
    const indicadores = page.getByRole('region', { name: 'Indicadores do mês' });
    await expect(indicadores).toContainText('Conversão no mês');
    await expect(indicadores).toContainText('50,0%');
    await expect(indicadores).toContainText('1 convertido(s)');
    await expect(indicadores).toContainText('0 para hoje');
    await expect(page.getByRole('region', { name: 'Coluna Perdido' })).toContainText('Para ver os leads fechados, mude o filtro Situação.');

    const novo = page.getByRole('region', { name: 'Coluna Novo' });
    await expect(novo.getByRole('button', { name: 'Abrir lead Maria Lead' })).toContainText('Contato vencido: 01/01/2020');

    await novo.getByLabel('Mover Maria Lead para').selectOption('2');
    await expect.poll(() => movido).toEqual({ estagioId: 2 });

    // Soltar em Perdido pede o motivo.
    await page.getByRole('region', { name: 'Coluna Em contato' }).getByLabel('Mover João Lead para').selectOption('8');
    const janela = page.getByRole('dialog', { name: 'João Lead' });
    await janela.getByLabel('Motivo da perda *').selectOption('Fechou com outro escritório');
    await janela.getByLabel('Observação').fill('Preferiu escritório da cidade');
    await janela.getByRole('button', { name: 'Confirmar perda' }).click();
    await expect(page.getByText('Lead marcado como perdido.')).toBeVisible();
    expect(perda).toEqual({ motivo: 'Fechou com outro escritório', observacao: 'Preferiu escritório da cidade' });
  });

  test('Filtro por responsável e ordem do funil arrastando a coluna pelo título', async ({ page }) => {
    const buscas: string[] = [];
    let ordem: unknown = null;
    await page.route('**/api/v1/users?**', (route) =>
      json(route, [{ id: 'u-ana', nome: 'Ana Gestora' }, { id: 'u-bia', nome: 'Bia Atendente' }]),
    );
    await page.route('**/api/v1/crm/leads?**', (route) => {
      buscas.push(route.request().url());
      return json(route, [lead(10, 'Maria Lead', 1)]);
    });
    await page.route('**/api/v1/crm/estagios/ordem', (route) => {
      ordem = route.request().postDataJSON();
      return json(route, ESTAGIOS);
    });

    await page.goto('/administrativo/crm/leads');
    // Na primeira coluna o cartão tem os atalhos de WhatsApp e e-mail.
    await expect(page.getByRole('button', { name: 'WhatsApp para Maria Lead' })).toBeVisible();
    await page.getByLabel('Responsável').selectOption({ label: 'Bia Atendente' });
    await expect.poll(() => buscas.some((u) => u.includes('responsavelId=u-bia'))).toBe(true);
    await page.getByLabel('Responsável').selectOption({ label: 'Só os meus' });
    await expect.poll(() => buscas.some((u) => u.includes('meus=true'))).toBe(true);

    await page.getByTitle('Arraste para mudar a ordem do funil').filter({ hasText: 'Em contato' })
      .dragTo(page.getByRole('region', { name: 'Coluna Novo' }));
    await expect.poll(() => (ordem as { ids?: number[] } | null)?.ids?.slice(0, 2)).toEqual([2, 1]);
  });

  test('Novo lead: indicação pede quem indicou e grava os dados', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/crm/leads?**', (route) => json(route, []));
    await page.route('**/api/v1/crm/leads', (route) => {
      enviado = route.request().postDataJSON();
      return json(
        route,
        { ...lead(20, 'Ana Nova', 1), ...enviado, cpfCnpj: null, indicadoPor: 'Dr. Paulo', necessidade: null, observacaoPerda: null, fechadoEm: null, historico: [] },
        201,
      );
    });

    await page.goto('/administrativo/crm/leads');
    await page.getByRole('button', { name: 'Novo lead', exact: true }).click();
    const janela = page.getByRole('dialog', { name: 'Novo lead' });
    await janela.getByLabel('Nome *').fill('Ana Nova');
    await expect(janela.getByLabel('Indicado por')).toHaveCount(0);
    await janela.getByLabel('Origem').selectOption('Indicação de parceiro');
    await janela.getByLabel('Indicado por').fill('Dr. Paulo');
    await janela.getByLabel('Celular / WhatsApp').fill('(51) 98888-1111');
    await janela.getByLabel('Valor estimado (R$)').fill('2500,50');
    await janela.getByRole('button', { name: 'Cadastrar lead' }).click();

    await expect(page.getByText('Lead cadastrado.')).toBeVisible();
    expect(enviado).toMatchObject({
      nome: 'Ana Nova',
      tipo: 'pf',
      origem: 'Indicação de parceiro',
      indicadoPor: 'Dr. Paulo',
      celular: '(51) 98888-1111',
      valorEstimado: 2500.5,
    });
    // Depois de gravar, a janela mostra as ações e o histórico.
    await expect(page.getByRole('dialog', { name: 'Ana Nova' }).getByRole('heading', { name: 'Histórico de contatos' })).toBeVisible();
  });

  test('Enviar WhatsApp para a coluna com a mensagem padrão mostra quem não recebeu', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/crm/leads?**', (route) =>
      json(route, [lead(10, 'Maria Lead', 1), lead(12, 'Pedro Sem Celular', 1, { celular: null })]),
    );
    await page.route('**/api/v1/crm/enviar', (route) => {
      enviado = route.request().postDataJSON();
      return json(route, { enviados: [{ id: 10, nome: 'Maria Lead' }], falhas: [{ id: 12, nome: 'Pedro Sem Celular', motivo: 'sem celular válido' }] }, 201);
    });

    await page.goto('/administrativo/crm/leads');
    await page.getByRole('button', { name: 'WhatsApp para todos de Novo' }).click();
    const janela = page.getByRole('dialog', { name: 'Enviar mensagem' });
    await expect(janela).toContainText('todos os leads da coluna "Novo" (2)');
    await janela.getByLabel('Mensagem padrão').selectOption('1');
    await expect(janela.getByLabel('Mensagem *')).toHaveValue('Olá {primeiro_nome}!');
    await janela.getByRole('button', { name: 'Enviar' }).click();

    await expect(janela.getByRole('status')).toContainText('1 mensagem enviada');
    await expect(janela.getByRole('status')).toContainText('Pedro Sem Celular: sem celular válido');
    expect(enviado).toEqual({ canal: 'whatsapp', estagioId: 1, texto: 'Olá {primeiro_nome}!', assinatura: 'Equipe' });
  });

  test('Mensagens padrão: cadastra uma mensagem', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/crm/mensagens', (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      enviado = route.request().postDataJSON();
      return json(route, { id: 2, ...enviado }, 201);
    });

    await page.goto('/administrativo/crm/mensagens');
    await expect(page.getByRole('cell', { name: 'Boas-vindas', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Nova mensagem' }).click();
    await page.getByLabel('Título *').fill('Retorno da proposta');
    await page.getByLabel('Texto *').fill('Oi {primeiro_nome}, conseguiu ver a proposta?');
    await page.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Mensagem cadastrada.')).toBeVisible();
    expect(enviado).toEqual({ titulo: 'Retorno da proposta', texto: 'Oi {primeiro_nome}, conseguiu ver a proposta?', assinatura: '' });
  });

  test('Redes sociais: grava o site, gera a chave e escolhe o rodízio', async ({ page }) => {
    let cfg = { distribuicao: 'fixo', responsavelPadraoId: null, rodizio: [] as string[], siteUrl: null as string | null, siteChave: false, siteChaveEm: null as string | null, siteRecebidos: 0 };
    const gravados: unknown[] = [];
    await page.route('**/api/v1/users?**', (route) =>
      json(route, [{ id: 'u-ana', nome: 'Ana Gestora' }, { id: 'u-bia', nome: 'Bia Atendente' }]),
    );
    await page.route('**/api/v1/crm/redes', (route) => {
      if (route.request().method() === 'PUT') {
        const enviado = route.request().postDataJSON();
        gravados.push(enviado);
        cfg = { ...cfg, ...enviado };
      }
      return json(route, cfg);
    });
    await page.route('**/api/v1/crm/redes/chave-site', (route) => {
      cfg = { ...cfg, siteChave: true, siteChaveEm: '2026-12-17T22:00:00Z' };
      return json(route, { ...cfg, chave: 'abc.CHAVE-DE-TESTE' }, 201);
    });

    await page.goto('/administrativo/crm/redes-sociais');
    await expect(page.getByRole('heading', { name: 'Redes sociais' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Facebook e Instagram' })).toContainText('Não conectada');
    const site = page.getByRole('region', { name: 'Formulário do site' });
    await expect(site).toContainText('Sem chave');
    await expect(site).toContainText('/v1/crm/entrada/site');

    await site.getByLabel('Endereço do site').fill('www.escritorio.com.br');
    await site.getByRole('button', { name: 'Gerar chave do site' }).click();
    await expect(site).toContainText('abc.CHAVE-DE-TESTE');
    await expect(site).toContainText('Ativa');
    expect(gravados[0]).toMatchObject({ siteUrl: 'www.escritorio.com.br' });

    const quem = page.getByRole('region', { name: 'Quem recebe os leads que chegam' });
    await quem.getByLabel('Como distribuir').selectOption('rodizio');
    await quem.getByLabel('Ana Gestora').check();
    await quem.getByLabel('Bia Atendente').check();
    await quem.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Configuração gravada.')).toBeVisible();
    expect(gravados.at(-1)).toMatchObject({ distribuicao: 'rodizio', rodizio: ['u-ana', 'u-bia'] });
  });
});
