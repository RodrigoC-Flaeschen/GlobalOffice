import { test, expect, type Route } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Etapa C da comparação com o sistema antigo: Controle de ponto (Administrativo).
 * Botão "Registrar ponto" do topo, Grade de horários, Consulta/folha de ponto e
 * Ajustes e abonos. As respostas da API são simuladas no navegador (page.route)
 * para não gravar batidas na homologação.
 */
const json = (route: Route, corpo: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data: corpo }) });

const ESCRITORIO = { latitude: -30.0277, longitude: -51.2287 };

test.use({ geolocation: ESCRITORIO, permissions: ['geolocation'] });

test.describe('Controle de ponto', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('Registrar ponto pelo topo: envia a localização e avisa quando precisa de autorização', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    const batidas = [{ id: 1, hora: '08:02', data: '2026-12-17', situacao: 'valida' }];
    await page.route('**/api/v1/ponto/hoje', (route) =>
      json(route, { data: '2026-12-17', grade: 'Comercial', batidas }),
    );
    await page.route('**/api/v1/ponto/registrar', (route) => {
      enviado = route.request().postDataJSON();
      batidas.push({ id: 2, hora: '12:30', data: '2026-12-17', situacao: 'pendente' });
      return json(route, { id: 2, data: '2026-12-17', hora: '12:30', situacao: 'pendente', avisos: ['Fora da grade de horários'] }, 201);
    });

    await page.getByRole('button', { name: 'Registrar ponto' }).click();
    const janela = page.getByRole('dialog', { name: 'Registrar ponto' });
    await expect(janela.getByText('Hoje, 17/12/2026 · grade Comercial')).toBeVisible();
    await expect(janela.getByRole('list', { name: 'Batidas de hoje' })).toContainText('08:02');

    await janela.getByRole('button', { name: 'Registrar agora' }).click();
    await expect(janela.getByRole('status')).toContainText('Ponto registrado às 12:30');
    await expect(janela.getByRole('status')).toContainText('fora da grade de horários');
    await expect(janela.getByRole('status')).toContainText('depois de autorizado pelo gestor');
    await expect(janela.getByRole('list', { name: 'Batidas de hoje' })).toContainText('Aguardando autorização');
    expect(enviado).toMatchObject(ESCRITORIO);
  });

  test('Registrar ponto bloqueado mostra o motivo', async ({ page }) => {
    await page.route('**/api/v1/ponto/hoje', (route) => json(route, { data: '2026-12-17', grade: null, batidas: [] }));
    await page.route('**/api/v1/ponto/registrar', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, statusCode: 400, message: 'Ponto não registrado: fora do local permitido. Fale com o seu gestor.' }),
      }),
    );
    await page.getByRole('button', { name: 'Registrar ponto' }).click();
    const janela = page.getByRole('dialog', { name: 'Registrar ponto' });
    await expect(janela.getByText('Nenhuma batida ainda.')).toBeVisible();
    await janela.getByRole('button', { name: 'Registrar agora' }).click();
    await expect(janela.getByRole('alert')).toContainText('fora do local permitido');
  });

  test('Grade de horários: cadastra com dois turnos e tolerância', async ({ page }) => {
    let enviado: Record<string, unknown> | null = null;
    await page.route('**/api/v1/ponto/grades', (route) => {
      if (route.request().method() === 'POST') {
        enviado = route.request().postDataJSON();
        return json(route, { id: 7, ...enviado }, 201);
      }
      return json(route, enviado ? [{ id: 7, usuarios: 0, ...enviado }] : []);
    });

    await page.goto('/administrativo/ponto/grades');
    await expect(page.getByRole('heading', { name: 'Grade de Horários' })).toBeVisible();
    await expect(page.getByText('Nenhuma grade cadastrada')).toBeVisible();

    await page.getByRole('button', { name: 'Nova grade' }).first().click();
    await page.getByLabel('Título *').fill('Meio período');
    await page.getByLabel('Entrada do 2º turno (tarde)').fill('');
    await page.getByLabel('Saída do 2º turno (tarde)').fill('');
    await page.getByLabel('Tolerância (minutos)').fill('15');
    await page.getByLabel('Sábado').check();
    await page.getByRole('button', { name: 'Gravar' }).click();

    await expect(page.getByText('Grade cadastrada.')).toBeVisible();
    expect(enviado).toMatchObject({
      titulo: 'Meio período',
      turnos: [
        { entrada: '08:00', saida: '12:00' },
        { entrada: null, saida: null },
        { entrada: null, saida: null },
      ],
      toleranciaMin: 15,
      extraSabado: true,
    });
    await expect(page.getByRole('cell', { name: '08:00–12:00' })).toBeVisible();
  });

  test('Consulta: folha de ponto com totais e saldo negativo', async ({ page }) => {
    await page.route('**/api/v1/ponto/acesso', (route) => json(route, { verTodos: false }));
    await page.route('**/api/v1/ponto/folha?**', (route) =>
      json(route, {
        usuario: { id: 'u1', nome: 'Operador E2E', grade: 'Comercial' },
        gradeConfigurada: true,
        dias: [
          { data: '2026-12-14', diaSemana: 1, feriado: false, pares: [{ entrada: '08:00', saida: '12:00' }, { entrada: '13:00', saida: '17:00' }], incompleto: false, trabalhado: 480, abonado: 0, previsto: 540, saldo: -60, abonos: [] },
          { data: '2026-12-15', diaSemana: 2, feriado: false, pares: [], incompleto: false, trabalhado: 0, abonado: 300, previsto: 540, saldo: -240, abonos: [{ id: 1, data: '2026-12-15', turno: 2, tipoAbono: 'Atestado médico', observacao: null }] },
        ],
        totais: { trabalhado: 480, abonado: 300, previsto: 1080, saldo: -300 },
      }),
    );

    await page.goto('/administrativo/ponto/consulta?de=2026-12-14&ate=2026-12-15');
    await expect(page.getByRole('heading', { name: 'Consulta de Ponto' })).toBeVisible();
    await expect(page.getByLabel('Usuário')).toHaveCount(0);
    await expect(page.getByRole('cell', { name: '08:00–12:00  13:00–17:00' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '2º turno: Atestado médico' })).toBeVisible();
    const totais = page.getByRole('row', { name: /Totais do período/ });
    await expect(totais).toContainText('8:00');
    await expect(totais).toContainText('5:00');
    await expect(totais).toContainText('18:00');
    await expect(totais).toContainText('-5:00');
  });

  test('Ajustes e abonos: autoriza a batida pendente e inclui uma batida com motivo', async ({ page }) => {
    const usuarios = [{ id: '11111111-1111-4111-8111-111111111111', nome: 'Operador E2E' }];
    let pendentes = [{ id: 5, userId: usuarios[0].id, usuario: 'Operador E2E', dataHora: '2026-12-17T15:30:00Z', motivo: 'Fora do local permitido' }];
    let decisao: Record<string, unknown> | null = null;
    let incluida: Record<string, unknown> | null = null;

    await page.route('**/api/v1/users?**', (route) => json(route, { data: usuarios, pagination: { total: 1 } }));
    await page.route('**/api/v1/tabelas/tipos-abono', (route) => json(route, [{ id: 1, descricao: 'Atestado médico' }]));
    await page.route('**/api/v1/ponto/pendentes', (route) => json(route, pendentes));
    await page.route('**/api/v1/ponto/registros/5/situacao', (route) => {
      decisao = route.request().postDataJSON();
      pendentes = [];
      return json(route, { id: 5, situacao: 'valida' });
    });
    await page.route('**/api/v1/ponto/registros?**', (route) => json(route, []));
    await page.route('**/api/v1/ponto/folha?**', (route) =>
      json(route, { usuario: { id: usuarios[0].id, nome: 'Operador E2E', grade: null }, gradeConfigurada: false, dias: [], totais: { trabalhado: 0, abonado: 0, previsto: 0, saldo: 0 } }),
    );
    await page.route('**/api/v1/ponto/registros', (route) => {
      incluida = route.request().postDataJSON();
      return json(route, { id: 9 }, 201);
    });

    await page.goto('/administrativo/ponto/ajustes');
    await expect(page.getByRole('heading', { name: 'Aguardando autorização (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Autorizar' }).click();
    await expect(page.getByText('Batida autorizada.')).toBeVisible();
    expect(decisao).toEqual({ situacao: 'valida' });
    await expect(page.getByRole('heading', { name: /Aguardando autorização/ })).toHaveCount(0);

    await page.getByLabel('Usuário').selectOption(usuarios[0].id);
    await expect(page.getByText('Nenhuma batida no período')).toBeVisible();
    await page.getByRole('button', { name: 'Incluir batida' }).click();
    const janela = page.getByRole('dialog', { name: 'Incluir batida' });
    await janela.getByLabel('Data *').fill('2026-12-16');
    await janela.getByLabel('Hora *').fill('08:00');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    // Sem o motivo o navegador não deixa gravar.
    expect(incluida).toBeNull();
    await janela.getByLabel('Motivo do ajuste *').fill('Esqueceu de registrar a entrada');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Batida incluída.')).toBeVisible();
    expect(incluida).toEqual({
      userId: usuarios[0].id,
      dataHora: '2026-12-16T08:00:00-03:00',
      motivo: 'Esqueceu de registrar a entrada',
    });
  });
});
