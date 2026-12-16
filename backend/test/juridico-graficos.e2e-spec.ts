/*
 * Testes de integração dos gráficos judiciais e dos totais da tela inicial (Jurídico,
 * etapa 9): agrupamentos, filtros e isolamento entre clientes.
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
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');

type Barra = {
  chave: string | null;
  rotulo: string | null;
  quantidade: number;
};
type Grafico = { titulo: string; total: number; barras: Barra[] };
type Totais = {
  processos: number;
  ativos: number;
  valorCausa: number;
  sucumbencia: number;
  honorarios: number;
};

d('Jurídico: Gráficos judiciais (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docJur = randomDoc();
  const docFin = randomDoc();
  const docOutro = randomDoc();
  let jur: string;
  let fin: string;
  let outro: string;
  const tokens: Record<string, string> = {};
  const ids: Record<string, number> = {};

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const grafico = async (query: object, quem = 'admin') =>
    corpo<Grafico>(
      await api()
        .get('/api/v1/juridico/graficos')
        .query(query)
        .set(como(quem))
        .expect(200),
    );
  /** Barras como { rótulo: quantidade }, sem rótulo vira "(vazio)". */
  const mapa = (g: Grafico) =>
    Object.fromEntries(
      g.barras.map((b) => [b.rotulo ?? '(vazio)', b.quantidade]),
    );
  const um = async (q: string, params: unknown[] = []) =>
    (await bancos[jur].query(q, params)).rows[0].id as number;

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
      modulos: string[],
    ) => {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [nome, doc],
        )
      ).rows[0].id as string;
      for (const m of modulos)
        await central.query(
          `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
          [id, m],
        );
      return id;
    };
    jur = await novoCliente('E2E Graficos', docJur, ['juridico']);
    fin = await novoCliente('E2E Graficos Fin', docFin, ['financeiro']);
    outro = await novoCliente('E2E Graficos B', docOutro, ['juridico']);
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin, outro])
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );

    ids.cobranca = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('tipos-acao', 'Cobrança') RETURNING id`,
    );
    ids.indenizacao = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('tipos-acao', 'Indenização') RETURNING id`,
    );
    ids.foro = await um(
      `INSERT INTO jur_foros (descricao, sigla) VALUES ('Tribunal de Justiça de São Paulo', 'TJSP') RETURNING id`,
    );
    ids.ana = await um(
      `INSERT INTO advogados (nome) VALUES ('Ana Advogada') RETURNING id`,
    );
    ids.bruno = await um(
      `INSERT INTO advogados (nome) VALUES ('Bruno Advogado') RETURNING id`,
    );
    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Cliente Gráfico') RETURNING id`,
    );
    const processo = async (
      pasta: string,
      acao: number | null,
      uf: string | null,
      ajuizamento: string | null,
      encerrado = false,
      valores: [number, number, number] = [0, 0, 0],
    ) =>
      um(
        `INSERT INTO jur_processos (pasta, acao_id, uf, data_ajuizamento, foro_id, data_encerramento,
                                    valor_causa, sucumbencia, honorarios_advocaticios)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [
          pasta,
          acao,
          uf,
          ajuizamento,
          ids.foro,
          encerrado ? '2026-01-10' : null,
          ...valores,
        ],
      );
    ids.p1 = await processo(
      'G-1',
      ids.cobranca,
      'SP',
      '2024-03-01',
      false,
      [10000, 1000, 500],
    );
    ids.p2 = await processo(
      'G-2',
      ids.cobranca,
      'sp',
      '2025-05-01',
      false,
      [5000.5, 0, 250],
    );
    ids.p3 = await processo(
      'G-3',
      ids.indenizacao,
      'DF',
      '2025-07-01',
      true,
      [2000, 300, 0],
    );
    ids.p4 = await processo('G-4', null, null, null);
    // Ana está em dois processos; o G-1 tem Ana e Bruno.
    for (const [p, a] of [
      [ids.p1, ids.ana],
      [ids.p1, ids.bruno],
      [ids.p2, ids.ana],
    ])
      await bancos[jur].query(
        `INSERT INTO jur_processo_advogados (processo_id, advogado_id) VALUES ($1, $2)`,
        [p, a],
      );
    await bancos[jur].query(
      `INSERT INTO jur_processo_partes (processo_id, polo, pessoa_id, principal) VALUES ($1, 'cliente', $2, true)`,
      [ids.p3, ids.cliente],
    );
    // Excluído não conta.
    await bancos[jur].query(
      `INSERT INTO jur_processos (pasta, acao_id, deleted_at) VALUES ('G-X', $1, now())`,
      [ids.cobranca],
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const login = async (cnpj: string) =>
      corpo<{ accessToken: string }>(
        await api()
          .post('/api/v1/auth/login')
          .send({ cnpj, login: 'admin', password: SENHA })
          .expect(200),
      ).accessToken;
    tokens.admin = await login(docJur);
    tokens.fin = await login(docFin);
    tokens.outro = await login(docOutro);
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [jur, fin, outro]);
      await central.end();
    }
  });

  it('cliente sem Jurídico recebe 403', async () => {
    for (const u of ['graficos', 'graficos/totais'])
      await api().get(`/api/v1/juridico/${u}`).set(como('fin')).expect(403);
  });

  it('por tipo de ação, do maior para o menor, com os sem ação', async () => {
    const g = await grafico({ agrupar: 'acao' });
    expect(g.titulo).toBe('Quantidade de processos por tipo de ação');
    expect(g.total).toBe(4);
    expect(g.barras.map((b) => [b.rotulo, b.quantidade])).toEqual([
      ['Cobrança', 2],
      ['Indenização', 1],
      [null, 1],
    ]);
  });

  it('por UF (sem diferenciar maiúsculas), foro, advogado e ano', async () => {
    expect(mapa(await grafico({ agrupar: 'uf' }))).toEqual({
      SP: 2,
      DF: 1,
      '(vazio)': 1,
    });
    expect(mapa(await grafico({ agrupar: 'foro' }))).toEqual({ TJSP: 4 });
    expect(mapa(await grafico({ agrupar: 'advogado' }))).toEqual({
      'Ana Advogada': 2,
      'Bruno Advogado': 1,
      '(vazio)': 2,
    });
    const anos = await grafico({ agrupar: 'ano' });
    expect(anos.barras.map((b) => [b.rotulo, b.quantidade])).toEqual([
      ['2024', 1],
      ['2025', 2],
      [null, 1],
    ]);
  });

  it('filtros: situação, ajuizamento, advogado, cliente e ação', async () => {
    expect((await grafico({ situacao: 'ativos' })).total).toBe(3);
    expect(mapa(await grafico({ situacao: 'encerrados' }))).toEqual({
      Indenização: 1,
    });
    expect(
      (
        await grafico({
          ajuizamentoDe: '2025-01-01',
          ajuizamentoAte: '2025-12-31',
        })
      ).total,
    ).toBe(2);
    expect((await grafico({ advogadoId: ids.ana })).total).toBe(2);
    expect(mapa(await grafico({ clienteId: ids.cliente }))).toEqual({
      Indenização: 1,
    });
    expect(
      mapa(await grafico({ agrupar: 'uf', acaoId: ids.cobranca })),
    ).toEqual({ SP: 2 });
  });

  it('totais da tela inicial', async () => {
    const t = corpo<Totais>(
      await api()
        .get('/api/v1/juridico/graficos/totais')
        .set(como('admin'))
        .expect(200),
    );
    expect(t).toEqual({
      processos: 4,
      ativos: 3,
      valorCausa: 17000.5,
      sucumbencia: 1300,
      honorarios: 750,
    });
  });

  it('agrupamento inválido é recusado', async () => {
    await api()
      .get('/api/v1/juridico/graficos')
      .query({ agrupar: 'cpf' })
      .set(como('admin'))
      .expect(400);
  });

  it('outro cliente só vê os processos dele', async () => {
    expect((await grafico({}, 'outro')).total).toBe(0);
    const t = corpo<Totais>(
      await api()
        .get('/api/v1/juridico/graficos/totais')
        .set(como('outro'))
        .expect(200),
    );
    expect(t.processos).toBe(0);
  });
});
