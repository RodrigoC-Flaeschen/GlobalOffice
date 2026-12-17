/*
 * Gestão de Cobrança (Financeiro) como módulo exclusivo, com a mesma regra de
 * Cobranças/Execuções: só o cliente com o recurso 'gestao-cobranca' ligado acessa as
 * rotas e vê o menu. Rodam contra um PostgreSQL real (ver docs/TESTES.md); sem
 * E2E_POSTGRES_DB são ignorados.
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
const ROTAS = [
  '/api/v1/gestao-cobranca/unidades',
  '/api/v1/gestao-cobranca/cobrancas',
  '/api/v1/gestao-cobranca/registros',
  '/api/v1/gestao-cobranca/textos-notificacao',
];

d('Financeiro: Gestão de Cobrança como módulo exclusivo (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = { com: randomDoc(), sem: randomDoc() };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const menu = async (quem: string) =>
    JSON.stringify(
      (await api().get('/api/v1/me/menu').set(como(quem)).expect(200)).body,
    );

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
    for (const [quem, comRecurso] of [
      ['com', true],
      ['sem', false],
    ] as const) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E GestCobr ${quem}`, docs[quem]],
        )
      ).rows[0].id as string;
      await central.query(
        `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, 'financeiro', true)`,
        [id],
      );
      if (comRecurso)
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active)
           VALUES ($1, 'financeiro', 'gestao-cobranca', true)`,
          [id],
        );
      ids[quem] = id;
    }
    bancos = await criarBancosDosClientes(DB!, Object.values(ids));
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of Object.values(ids))
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    for (const [quem, cnpj] of Object.entries(docs)) {
      const res = await api()
        .post('/api/v1/auth/login')
        .send({ cnpj, login: 'admin', password: SENHA })
        .expect(200);
      tokens[quem] = (res.body.data ?? res.body).accessToken;
    }
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('cliente com Financeiro mas sem o recurso recebe 403 e não vê o menu', async () => {
    for (const rota of ROTAS) {
      const res = await api().get(rota).set(como('sem')).expect(403);
      expect(res.body.message).toContain('gestao-cobranca');
    }
    const m = await menu('sem');
    expect(m).not.toContain('/financeiro/gestao-cobranca/');
    expect(m).not.toContain('/financeiro/config/cobranca');
    // O resto do Financeiro continua liberado.
    await api().get('/api/v1/financeiro/receitas').set(como('sem')).expect(200);
  });

  it('cliente com o recurso ligado acessa as rotas e vê o menu', async () => {
    for (const rota of ROTAS)
      await api().get(rota).set(como('com')).expect(200);
    const m = await menu('com');
    expect(m).toContain('/financeiro/gestao-cobranca/registros');
    expect(m).toContain('/financeiro/config/cobranca');
  });
});
