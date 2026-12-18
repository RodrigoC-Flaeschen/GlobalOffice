/*
 * Etapa H: Ajuda on-line. Toda pergunta fica registrada; sem IA configurada fica sem
 * resposta e o gerente (ou a Qualidata) vê a lista das perguntas sem resposta.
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

d('Ajuda on-line (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const doc = randomDoc();
  let tenantId = '';
  const tokens: Record<string, string> = {};
  let iaConfigurada = false;

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const login = async (usuario: string) =>
    corpo<{ accessToken: string }>(
      await api()
        .post('/api/v1/auth/login')
        .send({ cnpj: doc, login: usuario, password: SENHA })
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
    tenantId = (
      await central.query(
        `INSERT INTO tenants (nome, cnpj, status) VALUES ('E2E Ajuda', $1, 'ativo') RETURNING id`,
        [doc],
      )
    ).rows[0].id as string;
    await central.query(
      `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, 'administrativo', true)`,
      [tenantId],
    );
    iaConfigurada =
      (
        await central.query(
          `SELECT count(*)::int AS n FROM ia_configs WHERE coalesce(token, '') <> ''`,
        )
      ).rows[0].n > 0;
    bancos = await criarBancosDosClientes(DB!, [tenantId]);
    const hash = await bcrypt.hash(SENHA, 10);
    await bancos[tenantId].query(
      `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller) VALUES
         ('gerente', 'gerente', $1, 'gerente', true, false),
         ('operador', 'operador', $1, 'operador', true, false)`,
      [hash],
    );
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.gerente = await login('gerente');
    tokens.operador = await login('operador');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [tenantId]);
      await central.end();
    }
  });

  it('registra a pergunta e, sem IA, avisa que ficou sem resposta', async () => {
    const r = corpo<{ respondida: boolean; resposta: string }>(
      await api()
        .post('/api/v1/ajuda/perguntar')
        .set(como('operador'))
        .send({
          pergunta: 'Como emito um boleto?',
          tela: 'Financeiro > Boletos',
          telas: ['Financeiro > Boletos'],
        })
        .expect(200),
    );
    const linhas = (
      await bancos[tenantId].query(
        `SELECT pergunta, tela, resposta FROM ajuda_perguntas`,
      )
    ).rows;
    expect(linhas).toEqual([
      expect.objectContaining({
        pergunta: 'Como emito um boleto?',
        tela: 'Financeiro > Boletos',
      }),
    ]);
    if (!iaConfigurada) {
      expect(r).toEqual({
        respondida: false,
        resposta: expect.stringContaining('foi registrada'),
      });
      expect(linhas[0].resposta).toBeNull();
    }
    await api()
      .post('/api/v1/ajuda/perguntar')
      .set(como('operador'))
      .send({ pergunta: '  ' })
      .expect(400);
  });

  it('só o gerente vê as perguntas sem resposta', async () => {
    await api()
      .get('/api/v1/ajuda/sem-resposta')
      .set(como('operador'))
      .expect(403);
    const lista = corpo<{ pergunta: string }[]>(
      await api()
        .get('/api/v1/ajuda/sem-resposta')
        .set(como('gerente'))
        .expect(200),
    );
    if (!iaConfigurada)
      expect(lista.map((p) => p.pergunta)).toEqual(['Como emito um boleto?']);
  });
});
