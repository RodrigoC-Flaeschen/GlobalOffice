/*
 * Testes de integração da atualização monetária (Jurídico › Cálculos, etapa 9): índice
 * lido do banco central, cálculo, cálculos salvos e isolamento entre clientes.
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
/** Índice só deste teste, gravado no banco central e apagado no fim. */
const INDICE = `E2E${randomInt(100000)}`;

type Linha = {
  principal: number;
  corrigido: number;
  juros: number;
  multa: number;
  honorarios: number;
  total: number;
};
type Resultado = {
  lancamentos: { fator: number; corrigido: number; juros: number }[];
  quadro: { valores: Linha; despesas: Linha; totais: Linha };
  mesesSemIndice: string[];
  cabecalho: {
    cliente: string | null;
    processo: string | null;
    foro: string | null;
  };
  indice: { nome: string; ultimoMes: string | null } | null;
};

d('Jurídico: Atualização monetária (e2e)', () => {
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
  const um = async (q: string, params: unknown[] = []) =>
    (await bancos[jur].query(q, params)).rows[0].id as number;

  // Parcela de 1.000 em 10/01 e despesa de 100 em 01/02, atualizadas em 15/04/2026.
  // O índice tem jan (1%) e fev (2%); março não foi publicado.
  const calculo = () => ({
    dataAtualizacao: '2026-04-15',
    indice: INDICE,
    jurosMes: 1,
    multa: 10,
    multaSobre: 'corrigido',
    honorarios: 10,
    clienteId: ids.cliente,
    processoId: ids.processo,
    lancamentos: [
      { data: '2026-01-10', valor: 1000, titulo: 'Parcela 1', tipo: 'parcela' },
      { data: '2026-02-01', valor: 100, titulo: 'Custas', tipo: 'despesa' },
    ],
  });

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
    jur = await novoCliente('E2E Calculos', docJur, ['juridico']);
    fin = await novoCliente('E2E Calculos Fin', docFin, ['financeiro']);
    outro = await novoCliente('E2E Calculos B', docOutro, ['juridico']);
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin, outro])
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );
    await central.query(
      `INSERT INTO indices_correcao (indice, mes, percentual, fator, fator_acumulado)
       VALUES ($1, '2026-01-01', 1, 1.01, 1.01), ($1, '2026-02-01', 2, 1.02, 1.0302)`,
      [INDICE],
    );

    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Cliente Cálculo') RETURNING id`,
    );
    ids.foro = await um(
      `INSERT INTO jur_foros (descricao, sigla) VALUES ('Tribunal de Justiça de São Paulo', 'TJSP') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, foro_id) VALUES ('C-1', '0001234-56.2026.8.26.0100', $1) RETURNING id`,
      [ids.foro],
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
      await central.query('DELETE FROM indices_correcao WHERE indice = $1', [
        INDICE,
      ]);
      await apagarBancosDosClientes(central, bancos, [jur, fin, outro]);
      await central.end();
    }
  });

  it('cliente sem Jurídico recebe 403', async () => {
    await api()
      .get('/api/v1/juridico/calculos/indices')
      .set(como('fin'))
      .expect(403);
    await api()
      .post('/api/v1/juridico/calculos/processar')
      .set(como('fin'))
      .send(calculo())
      .expect(403);
  });

  it('lista os índices do banco central com o último mês publicado', async () => {
    const indices = corpo<{ indice: string; ultimoMes: string | null }[]>(
      await api()
        .get('/api/v1/juridico/calculos/indices')
        .set(como('admin'))
        .expect(200),
    );
    expect(indices).toContainEqual({ indice: INDICE, ultimoMes: '2026-02' });
  });

  it('processa: correção, juros, multa, honorários e mês sem índice', async () => {
    const r = corpo<Resultado>(
      await api()
        .post('/api/v1/juridico/calculos/processar')
        .set(como('admin'))
        .send(calculo())
        .expect(200),
    );
    // Parcela: jan × fev = 1,0302 → 1.030,20; juros 1% a.m. de 10/01 a 15/04 (95 dias).
    expect(r.lancamentos[0].fator).toBeCloseTo(1.0302, 6);
    expect(r.lancamentos[0].corrigido).toBe(1030.2);
    expect(r.lancamentos[0].juros).toBe(32.62);
    // Despesa: só fev → 102,00, sem juros (juros só sobre parcelas).
    expect(r.lancamentos[1].corrigido).toBe(102);
    expect(r.lancamentos[1].juros).toBe(0);
    expect(r.mesesSemIndice).toEqual(['2026-03']);
    const t = r.quadro.totais;
    expect(t.principal).toBe(1100);
    expect(t.corrigido).toBe(1132.2);
    expect(t.juros).toBe(32.62);
    expect(t.multa).toBeCloseTo(113.22, 2);
    expect(t.total).toBeCloseTo(
      t.corrigido + t.juros + t.multa + t.honorarios,
      2,
    );
    expect(r.cabecalho).toMatchObject({
      cliente: 'Cliente Cálculo',
      processo: 'C-1 · 0001234-56.2026.8.26.0100',
      foro: 'TJSP',
    });
    expect(r.indice).toEqual({ nome: INDICE, ultimoMes: '2026-02' });
  });

  it('recusa cálculo sem lançamentos, índice inexistente ou cliente de outro banco', async () => {
    const res = await api()
      .post('/api/v1/juridico/calculos/processar')
      .set(como('admin'))
      .send({ ...calculo(), lancamentos: [] })
      .expect(400);
    expect(JSON.stringify(res.body)).toContain(
      'Inclua ao menos uma parcela ou despesa.',
    );
    await api()
      .post('/api/v1/juridico/calculos/processar')
      .set(como('admin'))
      .send({ ...calculo(), indice: 'NAOEXISTE' })
      .expect(400);
    // O cliente e o processo existem só no banco do primeiro cliente.
    const r = await api()
      .post('/api/v1/juridico/calculos/processar')
      .set(como('outro'))
      .send(calculo());
    expect([400, 404]).toContain(r.status);
  });

  it('salva, recupera, altera e exclui cálculos, só no banco do cliente', async () => {
    const salvo = corpo<{ id: number; referencia: string; jurosMes: number }>(
      await api()
        .post('/api/v1/juridico/calculos')
        .set(como('admin'))
        .send({ ...calculo(), referencia: '  Cobrança C-1  ' })
        .expect(201),
    );
    expect(salvo.referencia).toBe('Cobrança C-1');
    expect(salvo.jurosMes).toBe(1);

    const lista = corpo<{ id: number; cliente: string; processo: string }[]>(
      await api()
        .get('/api/v1/juridico/calculos')
        .set(como('admin'))
        .expect(200),
    );
    expect(lista).toEqual([
      expect.objectContaining({
        id: salvo.id,
        cliente: 'Cliente Cálculo',
        processo: 'C-1 · 0001234-56.2026.8.26.0100',
      }),
    ]);
    expect(
      corpo<unknown[]>(
        await api()
          .get('/api/v1/juridico/calculos')
          .set(como('outro'))
          .expect(200),
      ),
    ).toEqual([]);
    await api()
      .get(`/api/v1/juridico/calculos/${salvo.id}`)
      .set(como('outro'))
      .expect(404);

    const alterado = corpo<{
      referencia: string;
      jurosMes: number;
      lancamentos: unknown[];
    }>(
      await api()
        .put(`/api/v1/juridico/calculos/${salvo.id}`)
        .set(como('admin'))
        .send({
          ...calculo(),
          referencia: 'Cobrança C-1 revisada',
          jurosMes: 0.5,
          lancamentos: calculo().lancamentos.slice(0, 1),
        })
        .expect(200),
    );
    expect(alterado).toMatchObject({
      referencia: 'Cobrança C-1 revisada',
      jurosMes: 0.5,
    });
    expect(alterado.lancamentos).toHaveLength(1);

    await api()
      .delete(`/api/v1/juridico/calculos/${salvo.id}`)
      .set(como('admin'))
      .expect(204);
    await api()
      .get(`/api/v1/juridico/calculos/${salvo.id}`)
      .set(como('admin'))
      .expect(404);
  });
});
