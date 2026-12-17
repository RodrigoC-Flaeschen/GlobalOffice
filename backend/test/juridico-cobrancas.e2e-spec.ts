/*
 * Testes de integração de Cobranças/Execuções (módulo exclusivo do Jurídico, recurso
 * cobrancas): a Qualidata liga o recurso no contrato do cliente, cadastro de devedores
 * com as parcelas da dívida, ajuizamento (cria ou liga o processo), planilha de cálculo,
 * acordo extrajudicial (sem processo) e isolamento entre clientes.
 * Rodam contra um PostgreSQL real (ver docs/TESTES.md); sem E2E_POSTGRES_DB são ignorados.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const MASTER_CNPJ = '26481887000170';
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');
const BASE = '/api/v1/juridico/cobrancas/devedores';

interface Devedor {
  id: number;
  nome: string;
  credor: string | null;
  dividaOriginal: number;
  parcelas: number;
  processoId: number | null;
  dataAjuizamento: string | null;
  dividas: {
    id: number;
    competencia: string;
    vencimento: string;
    valor: number;
  }[];
  acordos: { id: number; processoId: number | null }[];
}

d('Jurídico: Cobranças/Execuções (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = {
    jur: randomDoc(),
    sem: randomDoc(),
    fin: randomDoc(),
    outro: randomDoc(),
  };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const pessoas: Record<string, number> = {};
  let masterUser: string;
  let pessoaCentral: number;

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const login = async (cnpj: string, user: string) =>
    corpo<{ accessToken: string }>(
      await api()
        .post('/api/v1/auth/login')
        .send({ cnpj, login: user, password: SENHA })
        .expect(200),
    ).accessToken;

  beforeAll(async () => {
    process.env.POSTGRES_DB = DB;
    central = new Client({
      host: process.env.POSTGRES_HOST ?? 'localhost',
      port: Number(process.env.POSTGRES_PORT ?? 5432),
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: DB,
    });
    await central.connect();
    const novoCliente = async (
      nome: string,
      doc: string,
      modulo: string,
      cobrancas: boolean,
    ) => {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [nome, doc],
        )
      ).rows[0].id as string;
      await central.query(
        `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
        [id, modulo],
      );
      if (cobrancas)
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active)
           VALUES ($1, 'juridico', 'cobrancas', true)`,
          [id],
        );
      return id;
    };
    ids.jur = await novoCliente('E2E Cobr', docs.jur, 'juridico', true);
    ids.sem = await novoCliente('E2E Cobr Sem', docs.sem, 'juridico', false);
    ids.fin = await novoCliente('E2E Cobr Fin', docs.fin, 'financeiro', false);
    ids.outro = await novoCliente('E2E Cobr B', docs.outro, 'juridico', true);
    bancos = await criarBancosDosClientes(DB!, Object.values(ids));
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of Object.values(ids))
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );
    const b = bancos[ids.jur];
    for (const [k, nome, cpf] of [
      ['devedor', 'Devedor Exemplo', '123.456.789-09'],
      ['devedor2', 'Outra Devedora', '987.654.321-00'],
      ['credor', 'Plano de Saúde Exemplo', null],
    ] as const)
      pessoas[k] = (
        await b.query(
          `INSERT INTO pessoas (tipo, nome, cpf_cnpj) VALUES ('pf', $1, $2) RETURNING id`,
          [nome, cpf],
        )
      ).rows[0].id as number;
    // Usuário da Qualidata no banco central, para ligar o recurso no contrato.
    masterUser = (
      await central.query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('E2E Master Cobr', $1, $2, 'gerente', true, true) RETURNING id`,
        [`e2e-cobr-${randomInt(1e6)}`, hash],
      )
    ).rows[0].id as string;
    pessoaCentral = (
      await central.query(
        `INSERT INTO pessoas (tipo, nome, cpf_cnpj) VALUES ('pj', 'E2E Cobr Sem', $1) RETURNING id`,
        [docs.sem],
      )
    ).rows[0].id as number;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    for (const [quem, doc] of Object.entries(docs))
      tokens[quem] = await login(doc, 'admin');
    const [{ login: loginMaster }] = (
      await central.query(`SELECT login FROM users WHERE id = $1`, [masterUser])
    ).rows as { login: string }[];
    tokens.master = await login(MASTER_CNPJ, loginMaster);
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await central.query(
        `DELETE FROM cliente_modulos_exclusivos WHERE pessoa_id = $1`,
        [pessoaCentral],
      );
      await central.query(
        `DELETE FROM cliente_contratos WHERE pessoa_id = $1`,
        [pessoaCentral],
      );
      await central.query(
        `UPDATE tenants SET pessoa_id = NULL WHERE pessoa_id = $1`,
        [pessoaCentral],
      );
      await central.query(`DELETE FROM pessoas WHERE id = $1`, [pessoaCentral]);
      await central.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [
        masterUser,
      ]);
      await central.query(`DELETE FROM users WHERE id = $1`, [masterUser]);
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  const temNoMenu = async (quem: string) =>
    JSON.stringify(
      (await api().get('/api/v1/me/menu').set(como(quem)).expect(200)).body,
    ).includes('/juridico/cobrancas/devedores');

  it('sem o Jurídico ou sem o recurso Cobranças recebe 403', async () => {
    for (const quem of ['fin', 'sem'])
      await api().get(BASE).set(como(quem)).expect(403);
    // O menu segue o mesmo recurso: quem não tem não vê o Cadastro de devedores.
    expect(await temNoMenu('sem')).toBe(false);
    expect(await temNoMenu('jur')).toBe(true);
    // Diários e Anamnese fazem parte do Jurídico: aparecem sem recurso ligado.
    const menu = async (quem: string) =>
      JSON.stringify(
        (await api().get('/api/v1/me/menu').set(como(quem)).expect(200)).body,
      );
    for (const caminho of ['/juridico/diarios/gestor', '/juridico/anamnese']) {
      expect(await menu('sem')).toContain(caminho);
      expect(await menu('fin')).not.toContain(caminho);
    }
  });

  it('a Qualidata liga o recurso no contrato do cliente e ele passa a ter acesso', async () => {
    const antes = corpo<{
      recursos: { featureKey: string; ativo: boolean }[];
    }>(
      await api()
        .get(`/api/v1/pessoas/${pessoaCentral}/contrato`)
        .set(como('master'))
        .expect(200),
    );
    // Diários e Anamnese fazem parte do Jurídico; são exclusivos Cobranças (Jurídico),
    // Gestão de Cobrança (Financeiro) e CRM (Administrativo).
    expect(antes.recursos.map((r) => r.featureKey)).toEqual([
      'cobrancas',
      'gestao-cobranca',
      'crm',
    ]);
    expect(antes.recursos.every((r) => !r.ativo)).toBe(true);
    // O cliente não pode ligar o recurso para si mesmo.
    await api()
      .post(`/api/v1/pessoas/${pessoaCentral}/contrato`)
      .set(como('sem'))
      .send({ modJuridico: true, recursos: ['cobrancas'] })
      .expect(403);

    await api()
      .post(`/api/v1/pessoas/${pessoaCentral}/contrato`)
      .set(como('master'))
      .send({
        statusContrato: 'ativo',
        modJuridico: true,
        recursos: ['cobrancas', 'inventado'],
      })
      .expect(201);
    const r = await central.query(
      `SELECT feature_key, is_active FROM tenant_features WHERE tenant_id = $1 ORDER BY feature_key`,
      [ids.sem],
    );
    expect(r.rows).toEqual([
      { feature_key: 'cobrancas', is_active: true },
      { feature_key: 'crm', is_active: false },
      { feature_key: 'gestao-cobranca', is_active: false },
    ]);
    await api().get(BASE).set(como('sem')).expect(200);
    expect(await temNoMenu('sem')).toBe(true);
  });

  let devedor: number;

  it('cadastra o devedor, confere os dados e não repete para o mesmo credor', async () => {
    await api()
      .post(BASE)
      .set(como('jur'))
      .send({ pessoaId: pessoas.credor, credorId: pessoas.credor })
      .expect(400);
    await api()
      .post(BASE)
      .set(como('jur'))
      .send({ pessoaId: 999999 })
      .expect(400);
    const criado = corpo<Devedor>(
      await api()
        .post(BASE)
        .set(como('jur'))
        .send({
          pessoaId: pessoas.devedor,
          credorId: pessoas.credor,
          matricula: ' 000123 ',
          uf: 'df',
        })
        .expect(201),
    );
    devedor = criado.id;
    expect(criado).toMatchObject({
      nome: 'Devedor Exemplo',
      credor: 'Plano de Saúde Exemplo',
      dividaOriginal: 0,
      processoId: null,
    });
    const repetido = await api()
      .post(BASE)
      .set(como('jur'))
      .send({ pessoaId: pessoas.devedor, credorId: pessoas.credor })
      .expect(409);
    expect(JSON.stringify(repetido.body)).toContain('já está cadastrado');
    await api()
      .post(BASE)
      .set(como('jur'))
      .send({ pessoaId: pessoas.devedor2, credorId: pessoas.credor })
      .expect(201);
  });

  it('registra as parcelas da dívida e filtra a lista', async () => {
    await api()
      .post(`${BASE}/${devedor}/dividas`)
      .set(como('jur'))
      .send({ vencimento: '2025-04-10', valor: 0 })
      .expect(400);
    await api()
      .post(`${BASE}/${devedor}/dividas`)
      .set(como('jur'))
      .send({ competencia: '2025-13', vencimento: '2025-04-10', valor: 10 })
      .expect(400);
    await api()
      .post(`${BASE}/${devedor}/dividas`)
      .set(como('jur'))
      .send({ competencia: '2025-03', vencimento: '2025-04-10', valor: 150.5 })
      .expect(201);
    const dividas = corpo<Devedor['dividas']>(
      await api()
        .post(`${BASE}/${devedor}/dividas`)
        .set(como('jur'))
        .send({ vencimento: '2025-05-10', valor: 200.25 })
        .expect(201),
    );
    expect(dividas.map((x) => x.competencia)).toEqual(['2025-03', '2025-05']);

    const lista = corpo<{ data: Devedor[] }>(
      await api()
        .get(BASE)
        .query({ cpf: '123.456', ajuizamento: 'nao' })
        .set(como('jur'))
        .expect(200),
    );
    expect(lista.data).toHaveLength(1);
    expect(lista.data[0]).toMatchObject({
      id: devedor,
      dividaOriginal: 350.75,
      parcelas: 2,
    });
    const ate300 = corpo<{ data: Devedor[] }>(
      await api()
        .get(BASE)
        .query({ valorAte: 300, credorId: pessoas.credor })
        .set(como('jur'))
        .expect(200),
    );
    expect(ate300.data.map((x) => x.nome)).toEqual(['Outra Devedora']);

    const planilha = corpo<{
      clienteId: number;
      lancamentos: { data: string; valor: number; titulo: string }[];
    }>(
      await api()
        .get(`${BASE}/${devedor}/planilha`)
        .set(como('jur'))
        .expect(200),
    );
    expect(planilha.clienteId).toBe(pessoas.credor);
    expect(planilha.lancamentos).toEqual([
      expect.objectContaining({
        data: '2025-04-10',
        valor: 150.5,
        titulo: 'Competência 03/2025',
      }),
      expect.objectContaining({ data: '2025-05-10', valor: 200.25 }),
    ]);
  });

  it('outro cliente não enxerga nem altera o devedor', async () => {
    await api().get(`${BASE}/${devedor}`).set(como('outro')).expect(404);
    await api()
      .put(`${BASE}/${devedor}`)
      .set(como('outro'))
      .send({ matricula: 'x' })
      .expect(404);
    await api()
      .post(`${BASE}/${devedor}/dividas`)
      .set(como('outro'))
      .send({ vencimento: '2025-04-10', valor: 10 })
      .expect(404);
    const [divida] = corpo<Devedor>(
      await api().get(`${BASE}/${devedor}`).set(como('jur')).expect(200),
    ).dividas;
    await api()
      .put(`${BASE}/${devedor}/dividas/${divida.id}`)
      .set(como('outro'))
      .send({ vencimento: '2025-04-10', valor: 10 })
      .expect(404);
    await api()
      .delete(`${BASE}/${devedor}/dividas/${divida.id}`)
      .set(como('outro'))
      .expect(404);
    await api()
      .get(`${BASE}/${devedor}/planilha`)
      .set(como('outro'))
      .expect(404);
    await api()
      .post(`${BASE}/${devedor}/ajuizamento`)
      .set(como('outro'))
      .send({ numero: '0000001-00.2026.8.26.0100' })
      .expect(404);
    // tenantId no corpo é recusado: o cliente vem sempre do token.
    const pessoaOutro = corpo<{ id: number }>(
      await api()
        .post('/api/v1/pessoas')
        .set(como('outro'))
        .send({ tipo: 'pf', nome: 'Devedor do Outro' })
        .expect(201),
    );
    await api()
      .post(BASE)
      .set(como('outro'))
      .send({ pessoaId: pessoaOutro.id, tenantId: ids.jur })
      .expect(400);
    expect(
      corpo<{ data: unknown[] }>(
        await api().get(BASE).set(como('outro')).expect(200),
      ).data,
    ).toEqual([]);
  });

  it('ajuizamento cria o processo com as partes e pode ser desfeito', async () => {
    const ajuizado = corpo<Devedor>(
      await api()
        .post(`${BASE}/${devedor}/ajuizamento`)
        .set(como('jur'))
        .send({
          numero: '0700099-11.2026.8.07.0001',
          dataAjuizamento: '2026-12-10',
        })
        .expect(200),
    );
    expect(ajuizado.processoId).not.toBeNull();
    expect(ajuizado.dataAjuizamento).toBe('2026-12-10');
    const partes = await bancos[ids.jur].query(
      `SELECT polo, pessoa_id FROM jur_processo_partes WHERE processo_id = $1 ORDER BY polo`,
      [ajuizado.processoId],
    );
    expect(partes.rows).toEqual([
      { polo: 'cliente', pessoa_id: pessoas.credor },
      { polo: 'contraria', pessoa_id: pessoas.devedor },
    ]);
    const [proc] = (
      await bancos[ids.jur].query(
        `SELECT valor_causa::float AS v FROM jur_processos WHERE id = $1`,
        [ajuizado.processoId],
      )
    ).rows as { v: number }[];
    expect(proc.v).toBe(350.75);
    await api()
      .post(`${BASE}/${devedor}/ajuizamento`)
      .set(como('jur'))
      .send({ processoId: ajuizado.processoId })
      .expect(409);
    const sim = corpo<{ data: Devedor[] }>(
      await api()
        .get(BASE)
        .query({ ajuizamento: 'sim' })
        .set(como('jur'))
        .expect(200),
    );
    expect(sim.data.map((x) => x.id)).toEqual([devedor]);

    await api()
      .delete(`${BASE}/${devedor}/ajuizamento`)
      .set(como('jur'))
      .expect(200);
    const religado = corpo<Devedor>(
      await api()
        .post(`${BASE}/${devedor}/ajuizamento`)
        .set(como('jur'))
        .send({ processoId: ajuizado.processoId })
        .expect(200),
    );
    expect(religado.processoId).toBe(ajuizado.processoId);
  });

  it('acordo extrajudicial: sem processo, só com o devedor', async () => {
    await api()
      .post('/api/v1/juridico/acordos')
      .set(como('jur'))
      .send({ dataRegistro: '2026-12-16', valorInicial: 300 })
      .expect(400);
    const acordo = corpo<{
      id: number;
      processoId: number | null;
      devedor: string;
    }>(
      await api()
        .post('/api/v1/juridico/acordos')
        .set(como('jur'))
        .send({
          devedorId: pessoas.devedor2,
          dataRegistro: '2026-12-16',
          valorInicial: 300,
        })
        .expect(201),
    );
    expect(acordo).toMatchObject({
      processoId: null,
      devedor: 'Outra Devedora',
    });
    const lista = corpo<{ data: { id: number }[] }>(
      await api()
        .get('/api/v1/juridico/acordos')
        .query({ devedorId: pessoas.devedor2 })
        .set(como('jur'))
        .expect(200),
    );
    expect(lista.data.map((a) => a.id)).toEqual([acordo.id]);
    const [outra] = corpo<{ data: Devedor[] }>(
      await api()
        .get(BASE)
        .query({ busca: 'Outra' })
        .set(como('jur'))
        .expect(200),
    ).data;
    const detalhe = corpo<Devedor>(
      await api().get(`${BASE}/${outra.id}`).set(como('jur')).expect(200),
    );
    expect(detalhe.acordos).toEqual([
      expect.objectContaining({ id: acordo.id, processoId: null }),
    ]);
  });

  it('Consulta devedores: os cinco relatórios', async () => {
    const REL = '/api/v1/juridico/cobrancas/relatorios';
    await api().get(`${REL}/prescricoes`).set(como('fin')).expect(403);
    const [outra] = corpo<{ data: Devedor[] }>(
      await api()
        .get(BASE)
        .query({ busca: 'Outra' })
        .set(como('jur'))
        .expect(200),
    ).data;
    // Parcela antiga da Outra Devedora (sem processo): prescrita em 2026.
    await api()
      .post(`${BASE}/${outra.id}/dividas`)
      .set(como('jur'))
      .send({ vencimento: '2019-01-10', valor: 99.9 })
      .expect(201);
    // Acordo parcelado do devedor ajuizado: entrada de 100 + 3 × 50.
    const [{ processo_id: processo }] = (
      await bancos[ids.jur].query(
        `SELECT processo_id FROM jur_devedores WHERE id = $1`,
        [devedor],
      )
    ).rows as { processo_id: number }[];
    await bancos[ids.jur].query(
      `INSERT INTO jur_acordos (processo_id, devedor_id, data_registro, entrada_valor, parcelamentos)
       VALUES ($1, $2, '2026-11-05', 100, '[{"qtd":3,"valor":50,"primeiroVencimento":"2026-12-05"}]')`,
      [processo, pessoas.devedor],
    );
    const q = { ate: '2026-12-16' };
    const get = async <T>(rel: string, extra: object = {}) =>
      corpo<T>(
        await api()
          .get(`${REL}/${rel}`)
          .query({ ...q, ...extra })
          .set(como('jur'))
          .expect(200),
      );

    const presc = await get<{
      limitePrescricao: string;
      data: { nome: string; parcelas: number; valorPrescrito: number }[];
      totais: { devedores: number; valor: number };
    }>('prescricoes');
    expect(presc.limitePrescricao).toBe('2021-12-16');
    expect(presc.data).toEqual([
      expect.objectContaining({
        nome: 'Outra Devedora',
        parcelas: 1,
        valorPrescrito: 99.9,
      }),
    ]);
    expect(presc.totais).toEqual({ devedores: 1, valor: 99.9 });
    // Limite mais antigo que a parcela: nada prescrito. Valor de corte também filtra.
    expect(
      (
        await get<{ data: unknown[] }>('prescricoes', {
          limitePrescricao: '2018-12-31',
        })
      ).data,
    ).toEqual([]);
    expect(
      (await get<{ data: unknown[] }>('prescricoes', { valorCorte: 100 })).data,
    ).toEqual([]);

    const tot = await get<{
      data: Record<string, unknown>[];
      totais: Record<string, unknown>;
    }>('totalizacoes');
    expect(tot.data).toEqual([
      expect.objectContaining({
        uf: 'DF',
        devedores: 1,
        ajuizados: 1,
        comAcordo: 1,
        dividaOriginal: 350.75,
        valorAjuizado: 350.75,
      }),
      expect.objectContaining({
        uf: '—',
        devedores: 1,
        naoAjuizados: 1,
        comAcordo: 1,
        dividaOriginal: 99.9,
      }),
    ]);
    expect(tot.totais).toMatchObject({
      uf: 'Total',
      devedores: 2,
      dividaOriginal: 450.65,
    });
    const soDf = await get<{ data: { uf: string }[] }>('totalizacoes', {
      uf: 'df',
    });
    expect(soDf.data.map((l) => l.uf)).toEqual(['DF']);

    const aj = await get<{
      data: { nome: string; dataAjuizamento: string; valorCausa: number }[];
      meses: { mes: string; quantidade: number }[];
    }>('ajuizamentos', { de: '2026-12-01' });
    expect(aj.data).toEqual([
      expect.objectContaining({
        nome: 'Devedor Exemplo',
        dataAjuizamento: '2026-12-10',
        valorCausa: 350.75,
      }),
    ]);
    expect(aj.meses).toEqual([
      expect.objectContaining({ mes: '2026-12', quantidade: 1 }),
    ]);
    expect(
      (await get<{ data: unknown[] }>('ajuizamentos', { ate: '2026-11-30' }))
        .data,
    ).toEqual([]);

    const ac = await get<{
      data: {
        nome: string;
        valor: number;
        pagamentos: number;
        tipo: string;
        processoId: number | null;
      }[];
      totais: { quantidade: number; valor: number };
    }>('acordos');
    expect(ac.data).toEqual([
      expect.objectContaining({
        nome: 'Outra Devedora',
        tipo: 'vista',
        processoId: null,
      }),
      expect.objectContaining({
        nome: 'Devedor Exemplo',
        valor: 250,
        pagamentos: 4,
        tipo: 'parcelado',
      }),
    ]);
    expect(ac.totais).toMatchObject({ quantidade: 2, valor: 250 });
    const parcelados = await get<{ data: { nome: string }[] }>('acordos', {
      tipoAcordo: 'parcelado',
    });
    expect(parcelados.data.map((a) => a.nome)).toEqual(['Devedor Exemplo']);

    const ext = await get<{ data: Record<string, unknown>[] }>('extrato-uf');
    expect(ext.data).toEqual([
      expect.objectContaining({
        uf: 'DF',
        acordos: 1,
        aVista: 0,
        parcelados: 1,
        valor: 250,
        recebido: 0,
        emAberto: 250,
      }),
      expect.objectContaining({
        uf: '—',
        acordos: 1,
        aVista: 1,
        parcelados: 0,
      }),
    ]);

    // Outro cliente não vê nada dos devedores deste.
    const doOutro = corpo<{ data: unknown[] }>(
      await api().get(`${REL}/totalizacoes`).set(como('outro')).expect(200),
    );
    expect(doOutro.data).toEqual([]);
    await bancos[ids.jur].query(
      `DELETE FROM jur_acordos WHERE devedor_id = $1 AND data_registro = '2026-11-05'`,
      [pessoas.devedor],
    );
  });

  it('Gerar petição: preenche o modelo e guarda em Documentos Registrados', async () => {
    const PET = '/api/v1/juridico/cobrancas/peticao';
    await api().get(`${PET}/modelos`).set(como('fin')).expect(403);
    const [{ id: modeloId }] = (
      await bancos[ids.jur].query(
        `INSERT INTO documentos_templates (titulo, conteudo) VALUES ($1, $2) RETURNING id`,
        [
          'Cobrança geral',
          '<p>{NOME_CLIENTE} x {NOME_DEVEDOR} ({MATRICULA}), processo {NUMERO_PROCESSO}: {VALOR_DIVIDA} ({VALOR_DIVIDA_EXTENSO}).</p>{TABELA_DIVIDA}<p>{DESCONHECIDA}</p>',
        ],
      )
    ).rows as { id: number }[];
    const modelos = corpo<{ id: number; titulo: string }[]>(
      await api().get(`${PET}/modelos`).set(como('jur')).expect(200),
    );
    expect(modelos).toContainEqual({ id: modeloId, titulo: 'Cobrança geral' });
    await api().post(`${PET}/gerar`).set(como('jur')).send({}).expect(400);
    await api()
      .post(`${PET}/gerar`)
      .set(como('jur'))
      .send({ modeloId: 999999 })
      .expect(404);

    const doc = corpo<{ titulo: string; conteudo: string; cliente: string }>(
      await api()
        .post(`${PET}/gerar`)
        .set(como('jur'))
        .send({ modeloId, devedorId: devedor })
        .expect(200),
    );
    expect(doc.cliente).toBe('Plano de Saúde Exemplo');
    expect(doc.conteudo).toContain(
      'Plano de Saúde Exemplo x Devedor Exemplo (000123), processo 0700099-11.2026.8.07.0001',
    );
    expect(doc.conteudo).toMatch(
      /R\$\s350,75 \(trezentos e cinquenta reais e setenta e cinco centavos\)/,
    );
    expect(doc.conteudo).toContain('<table');
    expect(doc.conteudo).toContain('04/2025');
    expect(doc.conteudo).toContain('{DESCONHECIDA}');
    // Outro cliente não usa o devedor deste.
    await api()
      .post(`${PET}/gerar`)
      .set(como('outro'))
      .send({ modeloId: 1, devedorId: devedor })
      .expect(404);

    const salvo = corpo<{ id: number }>(
      await api()
        .post(PET)
        .set(como('jur'))
        .send({
          titulo: doc.titulo,
          conteudo: doc.conteudo,
          cliente: doc.cliente,
          modeloId,
        })
        .expect(201),
    );
    await api()
      .put(`${PET}/${salvo.id}`)
      .set(como('jur'))
      .send({ titulo: doc.titulo, conteudo: `${doc.conteudo}<p>Assinado</p>` })
      .expect(200);
    const [registrado] = (
      await bancos[ids.jur].query(
        `SELECT titulo, cliente_nome, template_id, conteudo FROM documentos_registrados WHERE id = $1`,
        [salvo.id],
      )
    ).rows as {
      titulo: string;
      cliente_nome: string;
      template_id: number;
      conteudo: string;
    }[];
    expect(registrado).toMatchObject({
      titulo: 'Cobrança geral',
      cliente_nome: 'Plano de Saúde Exemplo',
    });
    expect(registrado.conteudo).toContain('Assinado');
  });

  it('exclui a parcela da dívida e o devedor', async () => {
    const atual = corpo<Devedor>(
      await api().get(`${BASE}/${devedor}`).set(como('jur')).expect(200),
    );
    const restantes = corpo<Devedor['dividas']>(
      await api()
        .delete(`${BASE}/${devedor}/dividas/${atual.dividas[0].id}`)
        .set(como('jur'))
        .expect(200),
    );
    expect(restantes).toHaveLength(1);
    await api().delete(`${BASE}/${devedor}`).set(como('jur')).expect(204);
    await api().get(`${BASE}/${devedor}`).set(como('jur')).expect(404);
  });
});
