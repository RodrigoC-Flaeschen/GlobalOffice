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
import { CreateJuridicoBase1737000000145 } from '../src/database/migrations/1737000000145-CreateJuridicoBase';
import { CreateJuridicoProcessos1737000000146 } from '../src/database/migrations/1737000000146-CreateJuridicoProcessos';
import { CreateJuridicoAndamentosPrazos1737000000147 } from '../src/database/migrations/1737000000147-CreateJuridicoAndamentosPrazos';
import { CreateJuridicoAudiencias1737000000148 } from '../src/database/migrations/1737000000148-CreateJuridicoAudiencias';
import { CreateJuridicoPublicacoes1737000000149 } from '../src/database/migrations/1737000000149-CreateJuridicoPublicacoes';
import { CreateJuridicoPreParticipantesTarefas1737000000150 } from '../src/database/migrations/1737000000150-CreateJuridicoPreParticipantesTarefas';
import { CreateJuridicoFinanceiroAcordos1737000000151 } from '../src/database/migrations/1737000000151-CreateJuridicoFinanceiroAcordos';
import { CreateJuridicoContratosHonorarios1737000000152 } from '../src/database/migrations/1737000000152-CreateJuridicoContratosHonorarios';
import { CreateJuridicoRequisitorios1737000000153 } from '../src/database/migrations/1737000000153-CreateJuridicoRequisitorios';
import { CreateJuridicoJurisprudencias1737000000154 } from '../src/database/migrations/1737000000154-CreateJuridicoJurisprudencias';
import { CreateJuridicoCalculos1737000000155 } from '../src/database/migrations/1737000000155-CreateJuridicoCalculos';
import { CreateJuridicoAnamneses1737000000156 } from '../src/database/migrations/1737000000156-CreateJuridicoAnamneses';
import { CreateJuridicoDevedores1737000000157 } from '../src/database/migrations/1737000000157-CreateJuridicoDevedores';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');

d('Jurídico: foros e pasta automática (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docJur = randomDoc();
  const docFin = randomDoc();
  const docJur2 = randomDoc();
  let jur: string;
  let jur2: string;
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
    jur2 = await novoCliente('E2E Outro Jurídico', docJur2, 'juridico');
    bancos = await criarBancosDosClientes(DB!, [jur, fin, jur2]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin, jur2]) {
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('Gerente', 'gerente', $1, 'gerente', true, true)`,
        [hash],
      );
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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
    tokens.jur2 = await login(docJur2);
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [jur, fin, jur2]);
      await central.end();
    }
  });

  it('cliente sem o Jurídico contratado recebe 403 em todas as rotas', async () => {
    const semJur = { Authorization: `Bearer ${tokens.fin}` };
    const foro = { descricao: 'Foro X' };
    const pasta = { prefixo: 'X' };
    const chamadas = [
      () => api().get('/api/v1/juridico/foros'),
      () => api().get('/api/v1/juridico/foros/1'),
      () => api().post('/api/v1/juridico/foros').send(foro),
      () => api().put('/api/v1/juridico/foros/1').send(foro),
      () => api().delete('/api/v1/juridico/foros/1'),
      () => api().get('/api/v1/juridico/pastas-automaticas'),
      () => api().get('/api/v1/juridico/pastas-automaticas/previa'),
      () => api().post('/api/v1/juridico/pastas-automaticas').send(pasta),
      () => api().put('/api/v1/juridico/pastas-automaticas/1').send(pasta),
      () => api().delete('/api/v1/juridico/pastas-automaticas/1'),
    ];
    for (const chamar of chamadas) await chamar().set(semJur).expect(403);
  });

  it('outro cliente com Jurídico não vê nem mexe nos foros e regras do primeiro', async () => {
    const descricao = `Foro só do A ${randomDoc()}`;
    const foro = corpo(
      await api()
        .post('/api/v1/juridico/foros')
        .set(comJur())
        .send({ descricao })
        .expect(201),
    );
    const regra = corpo(
      await api()
        .post('/api/v1/juridico/pastas-automaticas')
        .set(comJur())
        .send({ prefixo: 'A-' })
        .expect(201),
    );
    const outro = { Authorization: `Bearer ${tokens.jur2}` };
    const lista = corpo(
      await api()
        .get('/api/v1/juridico/foros')
        .query({ busca: descricao })
        .set(outro)
        .expect(200),
    );
    expect(lista.pagination.total).toBe(0);
    // O banco do outro cliente está vazio: o mesmo id não existe lá.
    await api().get(`/api/v1/juridico/foros/${foro.id}`).set(outro).expect(404);
    await api()
      .put(`/api/v1/juridico/foros/${foro.id}`)
      .set(outro)
      .send({ descricao: 'Hack' })
      .expect(404);
    await api()
      .delete(`/api/v1/juridico/foros/${foro.id}`)
      .set(outro)
      .expect(404);
    await api()
      .put(`/api/v1/juridico/pastas-automaticas/${regra.id}`)
      .set(outro)
      .send({ prefixo: 'Hack' })
      .expect(404);
    await api()
      .delete(`/api/v1/juridico/pastas-automaticas/${regra.id}`)
      .set(outro)
      .expect(404);

    const noA = await bancos[jur].query(
      `SELECT descricao FROM jur_foros WHERE id = $1`,
      [foro.id],
    );
    expect(noA.rows[0].descricao).toBe(descricao);
  });

  it('foro gravado vai para o banco do cliente, não para o central', async () => {
    const descricao = `Foro E2E ${randomDoc()}`;
    const criado = corpo(
      await api()
        .post('/api/v1/juridico/foros')
        .set(comJur())
        .send({
          descricao,
          grupo: 'comum',
          grau: 1,
          uf: 'SP',
          comarca: 'Campinas',
        })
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
    await api()
      .post('/api/v1/juridico/foros')
      .set(comJur())
      .send({ descricao: '' })
      .expect(400);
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
    await api()
      .post('/api/v1/juridico/foros')
      .set(comJur())
      .send({ descricao: 'Foro X', uf: 'São Paulo' })
      .expect(400);
    await api().get('/api/v1/juridico/foros/999999').set(comJur()).expect(404);
    await api()
      .get('/api/v1/juridico/foros')
      .query({ limit: 101 })
      .set(comJur())
      .expect(400);
    await api()
      .get('/api/v1/juridico/foros')
      .query({ page: 0 })
      .set(comJur())
      .expect(400);
  });

  it('o próprio banco impede duas regras padrão de pasta', async () => {
    const banco = bancos[jur2];
    await banco.query(
      `INSERT INTO jur_pastas_automaticas (prefixo, padrao) VALUES ('P1', true)`,
    );
    await expect(
      banco.query(
        `INSERT INTO jur_pastas_automaticas (prefixo, padrao) VALUES ('P2', true)`,
      ),
    ).rejects.toThrow(/uq_jur_pastas_automaticas_padrao/);
    await banco.query(`DELETE FROM jur_pastas_automaticas`);
  });

  it('consulta filtra por UF, busca e foros sem parâmetro dos robôs', async () => {
    const marca = randomDoc();
    const criar = (dados: Record<string, unknown>) =>
      api()
        .post('/api/v1/juridico/foros')
        .set(comJur())
        .send(dados)
        .expect(201);
    await criar({
      descricao: `Vara ${marca} RJ`,
      uf: 'RJ',
      apiParametro: 'TJRJ',
    });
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
    expect((await listar({ uf: 'RJ' })).data.map((f) => f.descricao)).toEqual([
      `Vara ${marca} RJ`,
    ]);
    expect(
      (await listar({ situacao: 'sem-api' })).data.map((f) => f.descricao),
    ).toEqual([`Vara ${marca} MG`]);
    // Ordenação feita no servidor, pela coluna escolhida na tela.
    expect(
      (await listar({ ordem: 'uf', direcao: 'desc' })).data.map(
        (f) => f.descricao,
      ),
    ).toEqual([`Vara ${marca} RJ`, `Vara ${marca} MG`]);
    await api()
      .get('/api/v1/juridico/foros')
      .query({ ordem: 'senha' })
      .set(comJur())
      .expect(400);
  });

  it('excluir esconde o foro da lista, mas o registro continua no banco', async () => {
    const descricao = `Foro excluído ${randomDoc()}`;
    const { id } = corpo(
      await api()
        .post('/api/v1/juridico/foros')
        .set(comJur())
        .send({ descricao })
        .expect(201),
    );
    await api()
      .delete(`/api/v1/juridico/foros/${id}`)
      .set(comJur())
      .expect(200);
    await api().get(`/api/v1/juridico/foros/${id}`).set(comJur()).expect(404);
    const r = await bancos[jur].query(
      `SELECT deleted_at FROM jur_foros WHERE id = $1`,
      [id],
    );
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
      await api()
        .get('/api/v1/juridico/pastas-automaticas')
        .set(comJur())
        .expect(200),
    ) as { id: number; padrao: boolean }[];
    expect(lista.filter((r) => r.padrao).map((r) => r.id)).toEqual([b.id]);

    await api()
      .put(`/api/v1/juridico/pastas-automaticas/${a.id}`)
      .set(comJur())
      .send({ padrao: true })
      .expect(200);
    const previa = corpo(
      await api()
        .get('/api/v1/juridico/pastas-automaticas/previa')
        .set(comJur())
        .expect(200),
    );
    expect(previa.pasta).toBe('PJ-00042');

    // Vários processos gravados ao mesmo tempo nunca recebem a mesma pasta.
    const service = app.get(PastasAutomaticasService);
    const reservadas = await TenantContext.runInTenant(jur, () =>
      Promise.all(Array.from({ length: 10 }, () => service.reservarProxima())),
    );
    expect(new Set(reservadas).size).toBe(10);
    expect([...reservadas].sort()).toEqual(
      Array.from(
        { length: 10 },
        (_, i) => `PJ-${String(42 + i).padStart(5, '0')}`,
      ),
    );
  });

  it('as migrations do Jurídico desfazem (down) e refazem (up) sem erro', async () => {
    const banco = bancos[jur2];
    const runner = {
      query: (sql: string, params?: unknown[]) => banco.query(sql, params),
    } as never;
    // Desfaz da mais nova para a mais antiga (processos apontam para foros).
    const migrations = [
      new CreateJuridicoDevedores1737000000157(),
      new CreateJuridicoAnamneses1737000000156(),
      new CreateJuridicoCalculos1737000000155(),
      new CreateJuridicoJurisprudencias1737000000154(),
      new CreateJuridicoRequisitorios1737000000153(),
      new CreateJuridicoContratosHonorarios1737000000152(),
      new CreateJuridicoFinanceiroAcordos1737000000151(),
      new CreateJuridicoPreParticipantesTarefas1737000000150(),
      new CreateJuridicoPublicacoes1737000000149(),
      new CreateJuridicoAudiencias1737000000148(),
      new CreateJuridicoAndamentosPrazos1737000000147(),
      new CreateJuridicoProcessos1737000000146(),
      new CreateJuridicoBase1737000000145(),
    ];
    const existe = async (tabela: string) =>
      (await banco.query(`SELECT to_regclass($1) IS NOT NULL AS ok`, [tabela]))
        .rows[0].ok;
    for (const m of migrations) await m.down(runner);
    expect(await existe('jur_foros')).toBe(false);
    expect(await existe('jur_processos')).toBe(false);
    expect(await existe('jur_prazos')).toBe(false);
    expect(await existe('jur_audiencias')).toBe(false);
    expect(await existe('jur_publicacoes')).toBe(false);
    expect(await existe('jur_pre_participantes')).toBe(false);
    expect(await existe('jur_tarefas_vinculadas')).toBe(false);
    expect(await existe('jur_acordos')).toBe(false);
    expect(await existe('jur_lancamentos')).toBe(false);
    expect(await existe('jur_contratos_honorarios')).toBe(false);
    expect(await existe('jur_requisitorios')).toBe(false);
    expect(await existe('jur_jurisprudencias')).toBe(false);
    expect(await existe('jur_calculos')).toBe(false);
    expect(await existe('jur_anamneses')).toBe(false);
    expect(await existe('jur_devedores')).toBe(false);
    for (const m of [...migrations].reverse()) await m.up(runner);
    expect(await existe('jur_foros')).toBe(true);
    expect(await existe('jur_processos')).toBe(true);
    expect(await existe('jur_prazos')).toBe(true);
    expect(await existe('jur_audiencias')).toBe(true);
    expect(await existe('jur_publicacoes')).toBe(true);
    expect(await existe('jur_pre_participantes')).toBe(true);
    expect(await existe('jur_tarefas_vinculadas')).toBe(true);
    expect(await existe('jur_acordos_andamentos')).toBe(true);
    expect(await existe('jur_honorarios_parcelas')).toBe(true);
    expect(await existe('jur_requisitorios_eventos')).toBe(true);
    expect(await existe('jur_jurisprudencias')).toBe(true);
    expect(await existe('jur_calculos')).toBe(true);
    expect(await existe('jur_anamneses')).toBe(true);
    expect(await existe('jur_devedor_dividas')).toBe(true);
    // Acordo extrajudicial: processo opcional, mas precisa do processo ou do devedor.
    const acordos = await banco.query(
      `SELECT is_nullable FROM information_schema.columns
        WHERE table_name = 'jur_acordos' AND column_name = 'processo_id'`,
    );
    expect(acordos.rows[0].is_nullable).toBe('YES');
  });
});
