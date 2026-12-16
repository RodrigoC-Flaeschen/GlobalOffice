/*
 * Testes de integração da base do Jurídico (foros e pasta automática).
 * Rodam contra um PostgreSQL real (ver docs/TESTES.md); sem E2E_POSTGRES_DB são ignorados.
 *
 * Confere: módulo não contratado recebe 403, o que o cliente grava fica no banco dele,
 * filtros da consulta de foros e a numeração da pasta automática sem número repetido.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PastasAutomaticasService } from '../src/modules/juridico/pastas-automaticas/pastas-automaticas.service';
import { TenantContext } from '../src/common/tenant';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const randomDoc = () => Array.from({ length: 14 }, () => randomInt(10)).join('');

d('Jurídico: foros e pasta automática (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docJur = randomDoc();
  const docFin = randomDoc();
  let jur: string;
  let fin: string;
  const tokens: Record<string, string> = {};

  const api = () => request(app.getHttpServer());
  const comJur = () => ({ Authorization: `Bearer ${tokens.jur}` });
  const corpo = (res: request.Response) => res.body.data ?? res.body;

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

    const novoCliente = async (nome: string, doc: string, modulo: string) => {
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
      return id;
    };
    jur = await novoCliente('E2E Jurídico', docJur, 'juridico');
    fin = await novoCliente('E2E Só Financeiro', docFin, 'financeiro');
    bancos = await criarBancosDosClientes(DB!, [jur, fin]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin]) {
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('Gerente', 'gerente', $1, 'gerente', true, true)`,
        [hash],
      );
    }

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const login = async (cnpj: string) =>
      corpo(
        await api()
          .post('/api/v1/auth/login')
          .send({ cnpj, login: 'gerente', password: SENHA })
          .expect(200),
      ).accessToken as string;
    tokens.jur = await login(docJur);
    tokens.fin = await login(docFin);
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [jur, fin]);
      await central.end();
    }
  });

  it('cliente sem o Jurídico contratado recebe 403', async () => {
    for (const rota of ['/api/v1/juridico/foros', '/api/v1/juridico/pastas-automaticas']) {
      await api().get(rota).set('Authorization', `Bearer ${tokens.fin}`).expect(403);
    }
  });

  it('foro gravado vai para o banco do cliente, não para o central', async () => {
    const descricao = `Foro E2E ${randomDoc()}`;
    const criado = corpo(
      await api()
        .post('/api/v1/juridico/foros')
        .set(comJur())
        .send({ descricao, grupo: 'comum', grau: 1, uf: 'SP', comarca: 'Campinas' })
        .expect(201),
    );
    expect(criado.id).toEqual(expect.any(Number));

    const noCliente = await bancos[jur].query(
      `SELECT count(*)::int AS n FROM jur_foros WHERE descricao = $1`,
      [descricao],
    );
    expect(noCliente.rows[0].n).toBe(1);
    const noCentral = await central.query(
      `SELECT count(*)::int AS n FROM jur_foros WHERE descricao = $1`,
      [descricao],
    );
    expect(noCentral.rows[0].n).toBe(0);
  });

  it('recusa campos inválidos e campos protegidos', async () => {
    await api().post('/api/v1/juridico/foros').set(comJur()).send({ descricao: '' }).expect(400);
    await api()
      .post('/api/v1/juridico/foros')
      .set(comJur())
      .send({ descricao: 'Foro X', grupo: 'inexistente' })
      .expect(400);
    await api()
      .post('/api/v1/juridico/foros')
      .set(comJur())
      .send({ descricao: 'Foro X', tenantId: fin })
      .expect(400);
  });

  it('consulta filtra por UF, busca e foros sem parâmetro dos robôs', async () => {
    const marca = randomDoc();
    const criar = (dados: Record<string, unknown>) =>
      api().post('/api/v1/juridico/foros').set(comJur()).send(dados).expect(201);
    await criar({ descricao: `Vara ${marca} RJ`, uf: 'RJ', apiParametro: 'TJRJ' });
    await criar({ descricao: `Vara ${marca} MG`, uf: 'MG' });

    const listar = async (query: Record<string, string>) =>
      corpo(
        await api()
          .get('/api/v1/juridico/foros')
          .query({ busca: marca, ...query })
          .set(comJur())
          .expect(200),
      ) as { data: { descricao: string }[]; pagination: { total: number } };

    expect((await listar({})).pagination.total).toBe(2);
    expect((await listar({ uf: 'RJ' })).data.map((f) => f.descricao)).toEqual([`Vara ${marca} RJ`]);
    expect((await listar({ situacao: 'sem-api' })).data.map((f) => f.descricao)).toEqual([
      `Vara ${marca} MG`,
    ]);
  });

  it('excluir esconde o foro da lista, mas o registro continua no banco', async () => {
    const descricao = `Foro excluído ${randomDoc()}`;
    const { id } = corpo(
      await api().post('/api/v1/juridico/foros').set(comJur()).send({ descricao }).expect(201),
    );
    await api().delete(`/api/v1/juridico/foros/${id}`).set(comJur()).expect(200);
    await api().get(`/api/v1/juridico/foros/${id}`).set(comJur()).expect(404);
    const r = await bancos[jur].query(`SELECT deleted_at FROM jur_foros WHERE id = $1`, [id]);
    expect(r.rows[0].deleted_at).not.toBeNull();
  });

  it('pasta automática: só uma regra padrão e números sem repetir', async () => {
    const a = corpo(
      await api()
        .post('/api/v1/juridico/pastas-automaticas')
        .set(comJur())
        .send({ prefixo: 'PJ-', contador: 41, tamanho: 5, padrao: true })
        .expect(201),
    );
    const b = corpo(
      await api()
        .post('/api/v1/juridico/pastas-automaticas')
        .set(comJur())
        .send({ prefixo: 'ADM-', contador: 0, tamanho: 4, padrao: true })
        .expect(201),
    );
    const lista = corpo(
      await api().get('/api/v1/juridico/pastas-automaticas').set(comJur()).expect(200),
    ) as { id: number; padrao: boolean }[];
    expect(lista.filter((r) => r.padrao).map((r) => r.id)).toEqual([b.id]);

    await api()
      .put(`/api/v1/juridico/pastas-automaticas/${a.id}`)
      .set(comJur())
      .send({ padrao: true })
      .expect(200);
    const previa = corpo(
      await api().get('/api/v1/juridico/pastas-automaticas/previa').set(comJur()).expect(200),
    );
    expect(previa.pasta).toBe('PJ-00042');

    // Vários processos gravados ao mesmo tempo nunca recebem a mesma pasta.
    const service = app.get(PastasAutomaticasService);
    const reservadas = await TenantContext.runInTenant(jur, () =>
      Promise.all(Array.from({ length: 10 }, () => service.reservarProxima())),
    );
    expect(new Set(reservadas).size).toBe(10);
    expect([...reservadas].sort()).toEqual(
      Array.from({ length: 10 }, (_, i) => `PJ-${String(42 + i).padStart(5, '0')}`),
    );
  });
});
