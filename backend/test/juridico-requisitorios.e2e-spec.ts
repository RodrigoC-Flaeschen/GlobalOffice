/*
 * Testes de integração de RPV / Precatórios (Jurídico, etapa 8): cadastro, histórico
 * de situações, contadores, baixa (uma e em lote), e-mail ao executor, documento e
 * isolamento entre clientes.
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
import { EmailService } from '../src/modules/auth/email.service';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
/** Data relativa a hoje (AAAA-MM-DD), para os contadores não envelhecerem. */
const dia = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
};
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');

type Pagina<T> = { data: T[]; pagination: { total: number } };
type Requisitorio = {
  id: number;
  cliente: string | null;
  tipo: string;
  situacao: string;
  dataSituacao: string;
  valor: number | null;
  tribunal: string | null;
  executor: string | null;
  dataBaixa: string | null;
  valorLevantado: number | null;
  temDocumento: boolean;
  dataUltimoEmail: string | null;
  eventos: { evento: string; descricao: string | null }[];
};
type Totais = Record<string, number>;

d('Jurídico: RPV / Precatórios (e2e)', () => {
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
  const enviados: string[] = [];
  let executor = '';

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const url = (u: string) => `/api/v1/juridico/${u}`;
  const enviar =
    (m: 'post' | 'put') =>
    async <T>(u: string, dados: object, status = m === 'post' ? 201 : 200) =>
      corpo<T>(
        await api()[m](url(u)).set(como('admin')).send(dados).expect(status),
      );
  const post = enviar('post');
  const put = enviar('put');
  const get = async <T>(u: string, query: object = {}, status = 200) =>
    corpo<T>(
      await api().get(url(u)).query(query).set(como('admin')).expect(status),
    );
  const del = (u: string, status = 204) =>
    api().delete(url(u)).set(como('admin')).expect(status);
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
    jur = await novoCliente('E2E RPV', docJur, ['juridico']);
    fin = await novoCliente('E2E RPV Fin', docFin, ['financeiro']);
    outro = await novoCliente('E2E RPV B', docOutro, ['juridico']);
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin, outro])
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller, email)
         VALUES ('admin', 'admin', $1, 'gerente', true, false, 'admin@escritorio-e2e.com')`,
        [hash],
      );
    executor = (
      await bancos[jur].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller, email)
         VALUES ('Carla Executora', 'carla', $1, 'operador', true, false, 'carla@escritorio-e2e.com') RETURNING id`,
        [hash],
      )
    ).rows[0].id as string;

    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'José Requisitório E2E') RETURNING id`,
    );
    ids.foro = await um(
      `INSERT INTO jur_foros (descricao, sigla) VALUES ('Tribunal Regional Federal da 1ª Região', 'TRF1') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf, foro_id) VALUES ('RP-1', '0009999-11.2026.4.01.3400', 'DF', $1) RETURNING id`,
      [ids.foro],
    );
    await bancos[jur].query(
      `INSERT INTO jur_processo_partes (processo_id, polo, pessoa_id, principal) VALUES ($1, 'cliente', $2, true)`,
      [ids.processo, ids.cliente],
    );

    // Sem servidor de e-mail no teste: guarda para quem o aviso iria.
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue({
        send: (o: { to: string }) => {
          enviados.push(o.to);
          return Promise.resolve();
        },
      })
      .compile();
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
    for (const u of ['requisitorios', 'requisitorios/totais'])
      await api().get(url(u)).set(como('fin')).expect(403);
  });

  it('cadastro: cliente do processo, tribunal do foro e histórico das situações', async () => {
    const r = await post<Requisitorio>('requisitorios', {
      processoId: ids.processo,
      tipo: 'rpv',
      valor: 25000.5,
      numeroRequisicao: '2026.0001',
      executorId: executor,
    });
    ids.rpv = r.id;
    expect(r.cliente).toBe('José Requisitório E2E');
    expect(r.tribunal).toBe('TRF1');
    expect(r.situacao).toBe('expedicao-determinada');
    expect(r.executor).toBe('Carla Executora');
    expect(r.eventos).toHaveLength(1);

    await post('requisitorios', { processoId: ids.processo }, 400);
    await post(
      'requisitorios',
      { processoId: ids.processo, tipo: 'rpv', situacao: 'pago' },
      400,
    );
    await post(
      'requisitorios',
      {
        processoId: ids.processo,
        tipo: 'rpv',
        executorId: '00000000-0000-4000-8000-000000000000',
      },
      400,
    );

    const mudou = await put<Requisitorio>(`requisitorios/${r.id}`, {
      situacao: 'disponivel',
      dataSituacao: dia(-6),
    });
    expect(mudou.dataSituacao).toBe(dia(-6));
    expect(mudou.eventos.map((e) => e.descricao)[0]).toBe(
      'Expedição determinada → Disponível para levantamento',
    );
    // Mudar outro campo não cria evento.
    const igual = await put<Requisitorio>(`requisitorios/${r.id}`, {
      observacao: 'Aguardando o banco',
    });
    expect(igual.eventos).toHaveLength(2);
  });

  it('contadores e filtros', async () => {
    const antigo = await post<Requisitorio>('requisitorios', {
      processoId: ids.processo,
      tipo: 'precatorio',
      situacao: 'expedido',
      dataSituacao: dia(-200),
    });
    ids.antigo = antigo.id;
    const cancelado = await post<Requisitorio>('requisitorios', {
      processoId: ids.processo,
      tipo: 'alvara',
      situacao: 'cancelado',
    });
    ids.cancelado = cancelado.id;
    const t = await get<Totais>('requisitorios/totais');
    expect(t).toEqual(
      expect.objectContaining({
        'em-aberto': 2,
        disponivel: 1,
        'sem-noticias': 1,
        baixados: 0,
        cancelados: 1,
        todos: 3,
      }),
    );
    const semNoticias = await get<Pagina<Requisitorio>>('requisitorios', {
      grupo: 'sem-noticias',
    });
    expect(semNoticias.data.map((x) => x.id)).toEqual([antigo.id]);
    const precatorios = await get<Pagina<Requisitorio>>('requisitorios', {
      tipo: 'precatorio',
    });
    expect(precatorios.pagination.total).toBe(1);
    expect(
      (await get<Totais>('requisitorios/totais', { tipo: 'rpv' })).todos,
    ).toBe(1);
    const busca = await get<Pagina<Requisitorio>>('requisitorios', {
      busca: '2026.0001',
    });
    expect(busca.data.map((x) => x.id)).toEqual([ids.rpv]);
  });

  it('baixa: valor levantado, desfazer e baixa em lote', async () => {
    const b = await post<Requisitorio>(`requisitorios/${ids.rpv}/baixa`, {
      data: '2026-12-15',
      valorLevantado: 25000.5,
      observacao: 'Levantado pelo escritório',
    });
    expect(b.dataBaixa).toBe('2026-12-15');
    expect(b.valorLevantado).toBe(25000.5);
    expect(b.eventos[0].evento).toBe('baixa');
    await post(`requisitorios/${ids.rpv}/baixa`, { data: '2026-12-15' }, 409);
    const desfeita = corpo<Requisitorio>(
      await api()
        .delete(url(`requisitorios/${ids.rpv}/baixa`))
        .set(como('admin'))
        .expect(200),
    );
    expect(desfeita.dataBaixa).toBeNull();

    const lote = await post<{ baixados: number }>(
      'requisitorios/baixa-em-lote',
      { ids: [ids.rpv, ids.antigo], data: '2026-12-16' },
      200,
    );
    expect(lote.baixados).toBe(2);
    const de_novo = await post<{ baixados: number }>(
      'requisitorios/baixa-em-lote',
      { ids: [ids.rpv], data: '2026-12-16' },
      200,
    );
    expect(de_novo.baixados).toBe(0);
    await post(
      'requisitorios/baixa-em-lote',
      { ids: [], data: '2026-12-16' },
      400,
    );
    const t = await get<Totais>('requisitorios/totais');
    expect([t.baixados, t['em-aberto']]).toEqual([2, 0]);
  });

  it('e-mail ao executor', async () => {
    enviados.splice(0);
    const r = await post<{ enviadoPara: string[] }>(
      `requisitorios/${ids.rpv}/email-executor`,
      {},
      200,
    );
    expect(r.enviadoPara).toEqual(['carla@escritorio-e2e.com']);
    expect(enviados).toEqual(['carla@escritorio-e2e.com']);
    const depois = await get<Requisitorio>(`requisitorios/${ids.rpv}`);
    expect(depois.dataUltimoEmail).not.toBeNull();
    expect(depois.eventos[0].evento).toBe('email');
    // Sem executor, não há para quem mandar.
    await post(`requisitorios/${ids.cancelado}/email-executor`, {}, 400);
  });

  it('documento vinculado', async () => {
    await api()
      .post(url(`requisitorios/${ids.rpv}/documento`))
      .set(como('admin'))
      .attach('arquivo', Buffer.from('%PDF-1.4 requisição'), 'requisicao.pdf')
      .expect(201);
    expect(
      (await get<Requisitorio>(`requisitorios/${ids.rpv}`)).temDocumento,
    ).toBe(true);
    const arquivo = await api()
      .get(url(`requisitorios/${ids.rpv}/documento`))
      .set(como('admin'))
      .expect(200);
    expect(arquivo.headers['content-type']).toContain('application/pdf');
    await del(`requisitorios/${ids.rpv}/documento`);
    await get(`requisitorios/${ids.rpv}/documento`, {}, 404);
  });

  it('outro cliente não vê nem mexe nos requisitórios deste', async () => {
    const o = (m: 'get' | 'put' | 'post' | 'delete', u: string) =>
      api()[m](url(u)).set(como('outro'));
    expect(
      corpo<Pagina<Requisitorio>>(await o('get', 'requisitorios').expect(200))
        .data,
    ).toEqual([]);
    expect(
      corpo<Totais>(await o('get', 'requisitorios/totais').expect(200)).todos,
    ).toBe(0);
    await o('get', `requisitorios/${ids.rpv}`).expect(404);
    await o('put', `requisitorios/${ids.rpv}`).send({ valor: 1 }).expect(404);
    await o('post', `requisitorios/${ids.cancelado}/baixa`)
      .send({ data: '2026-12-16' })
      .expect(404);
    const lote = corpo<{ baixados: number }>(
      await o('post', 'requisitorios/baixa-em-lote')
        .send({ ids: [ids.cancelado], data: '2026-12-16' })
        .expect(200),
    );
    expect(lote.baixados).toBe(0);
    await o('delete', `requisitorios/${ids.rpv}`).expect(404);
    expect(
      (await get<Requisitorio>(`requisitorios/${ids.cancelado}`)).dataBaixa,
    ).toBeNull();
  });

  it('excluir', async () => {
    await del(`requisitorios/${ids.cancelado}`);
    await get(`requisitorios/${ids.cancelado}`, {}, 404);
    expect((await get<Totais>('requisitorios/totais')).todos).toBe(2);
  });
});
