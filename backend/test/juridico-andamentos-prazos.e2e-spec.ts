/*
 * Testes de integração de andamentos e prazos (Jurídico, etapa 3).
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
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');

/** Data (AAAA-MM-DD) a n dias de hoje, no horário de Brasília. */
const diaRelativo = (n: number) =>
  new Date(Date.now() - 3 * 3600_000 + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

type Prazo = {
  id: number;
  processoId: number;
  prazoFatal: string;
  prazoDesejado: string | null;
  executor: string | null;
  compromisso: string | null;
  cliente: string | null;
  cumpridoEm: string | null;
  atrasado: boolean;
  aviso?: { enviadoPara: string[]; erro?: string };
};
type Andamento = { id: number; andamento: string; data: string; cor: string };
type Pagina<T> = { data: T[]; pagination: { total: number } };

d('Jurídico: andamentos e prazos (e2e)', () => {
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
  let executorId: string;
  const enviados: string[] = [];

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const banco = () => bancos[jur];
  const post = async <T>(url: string, dados: object, status = 201) =>
    corpo<T>(
      await api()
        .post(`/api/v1/juridico/${url}`)
        .set(como('admin'))
        .send(dados)
        .expect(status),
    );
  const get = async <T>(url: string, query: object = {}, status = 200) =>
    corpo<T>(
      await api()
        .get(`/api/v1/juridico/${url}`)
        .query(query)
        .set(como('admin'))
        .expect(status),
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
    jur = await novoCliente('E2E Prazos', docJur, 'juridico');
    fin = await novoCliente('E2E Prazos Fin', docFin, 'financeiro');
    outro = await novoCliente('E2E Prazos B', docOutro, 'juridico');
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    const usuario = async (id: string, login: string, tipo: string) =>
      (
        await bancos[id].query(
          `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller, email)
           VALUES ($1, $1, $2, $3, true, false, $4) RETURNING id`,
          [login, hash, tipo, `${login}@escritorio-e2e.com`],
        )
      ).rows[0].id as string;
    const gestorId = await usuario(jur, 'admin', 'gerente');
    executorId = await usuario(jur, 'executor', 'operador');
    await usuario(fin, 'admin', 'gerente');
    await usuario(outro, 'admin', 'gerente');

    const um = async (sql: string, params: unknown[] = []) =>
      (await banco().query(sql, params)).rows[0].id as number;
    ids.compromisso = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('compromissos-prazos', 'Contestação') RETURNING id`,
    );
    ids.outraTabela = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('materias', 'Cível') RETURNING id`,
    );
    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Maria Prazo E2E') RETURNING id`,
    );
    ids.advogado = await um(
      `INSERT INTO advogados (nome, oab, email_notif) VALUES ('Dra. Ana E2E', 'SP1', 'ana@escritorio-e2e.com') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf, gestor_id) VALUES ('PZ-1', '0001111-22.2026.8.26.0100', 'SP', $1) RETURNING id`,
      [gestorId],
    );
    ids.processoRJ = await um(
      `INSERT INTO jur_processos (pasta, uf) VALUES ('PZ-2', 'RJ') RETURNING id`,
    );
    await banco().query(
      `INSERT INTO jur_processo_partes (processo_id, polo, pessoa_id, principal) VALUES ($1, 'cliente', $2, true)`,
      [ids.processo, ids.cliente],
    );
    await banco().query(
      `INSERT INTO jur_processo_advogados (processo_id, advogado_id) VALUES ($1, $2)`,
      [ids.processo, ids.advogado],
    );
    // Calendário do cliente: garante o feriado usado no cálculo.
    await banco().query(
      `INSERT INTO eventos (dia, evento) SELECT '20/11', 'Dia da Consciência Negra'
        WHERE NOT EXISTS (SELECT 1 FROM eventos WHERE dia = '20/11')`,
    );

    // Sem servidor de e-mail no teste: guarda para quem o aviso iria.
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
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

    const login = async (cnpj: string, user: string) =>
      corpo<{ accessToken: string }>(
        await api()
          .post('/api/v1/auth/login')
          .send({ cnpj, login: user, password: SENHA })
          .expect(200),
      ).accessToken;
    tokens.admin = await login(docJur, 'admin');
    tokens.fin = await login(docFin, 'admin');
    tokens.outro = await login(docOutro, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [jur, fin, outro]);
      await central.end();
    }
  });

  it('cliente sem Jurídico recebe 403', async () => {
    for (const url of ['andamentos?processoId=1', 'prazos'])
      await api().get(`/api/v1/juridico/${url}`).set(como('fin')).expect(403);
    await api()
      .post('/api/v1/juridico/prazos')
      .set(como('fin'))
      .send({})
      .expect(403);
  });

  it('andamentos: inclui, lista do mais novo para o mais antigo, busca, altera e exclui', async () => {
    const a1 = await post<Andamento>('andamentos', {
      processoId: ids.processo,
      data: '2026-11-10',
      horario: '09:30',
      andamento: 'Juntada de petição',
      fonte: 'TJSP',
    });
    expect(a1.cor).toBe('preto');
    const a2 = await post<Andamento>('andamentos', {
      processoId: ids.processo,
      data: '2026-11-12',
      andamento: 'Intimação para contestar',
      despacho: 'Cite-se o réu',
      cor: 'vermelho',
    });
    const lista = await get<Pagina<Andamento>>('andamentos', {
      processoId: ids.processo,
    });
    expect(lista.data.map((a) => a.id)).toEqual([a2.id, a1.id]);

    const busca = await get<Pagina<Andamento>>('andamentos', {
      processoId: ids.processo,
      busca: 'cite-se',
    });
    expect(busca.data.map((a) => a.id)).toEqual([a2.id]);

    await api()
      .put(`/api/v1/juridico/andamentos/${a1.id}`)
      .set(como('admin'))
      .send({ andamento: 'Juntada de petição inicial' })
      .expect(200);
    expect((await get<Andamento>(`andamentos/${a1.id}`)).andamento).toBe(
      'Juntada de petição inicial',
    );

    await api()
      .delete(`/api/v1/juridico/andamentos/${a1.id}`)
      .set(como('admin'))
      .expect(200);
    const depois = await get<Pagina<Andamento>>('andamentos', {
      processoId: ids.processo,
    });
    expect(depois.pagination.total).toBe(1);
  });

  it('andamentos: recusa texto vazio, cor fora da lista e processo inexistente', async () => {
    await post(
      'andamentos',
      { processoId: ids.processo, data: '2026-11-10', andamento: ' ' },
      400,
    );
    await post(
      'andamentos',
      {
        processoId: ids.processo,
        data: '2026-11-10',
        andamento: 'x',
        cor: 'rosa',
      },
      400,
    );
    await post(
      'andamentos',
      { processoId: 99999, data: '2026-11-10', andamento: 'x' },
      404,
    );
    await post(
      'andamentos',
      {
        processoId: ids.processo,
        data: '2026-11-10',
        andamento: 'x',
        processo: 1,
      },
      400,
    );
  });

  it('andamento avisa advogados e gestor por e-mail', async () => {
    const a = await post<Andamento & { aviso: { enviadoPara: string[] } }>(
      'andamentos',
      {
        processoId: ids.processo,
        data: '2026-11-13',
        andamento: 'Sentença publicada',
        avisar: {
          advogados: true,
          gestor: true,
          email: 'cliente@empresa-e2e.com',
        },
      },
    );
    const esperado = [
      'admin@escritorio-e2e.com',
      'ana@escritorio-e2e.com',
      'cliente@empresa-e2e.com',
    ];
    expect(a.aviso.enviadoPara.sort()).toEqual(esperado);
    expect(enviados.splice(0).sort()).toEqual(esperado);
  });

  it('calcula o prazo fatal em dias úteis com os feriados do cliente', async () => {
    const r = await get<{ prazoFatal: string }>('prazos/calcular', {
      dataInicial: '2026-11-12',
      dias: 15,
    });
    expect(r.prazoFatal).toBe('2026-12-04');
    // Recesso forense: 20/12 a 20/01 não conta.
    const recesso = await get<{ prazoFatal: string }>('prazos/calcular', {
      dataInicial: '2026-12-14',
      dias: 5,
    });
    expect(recesso.prazoFatal).toBe('2027-01-21');
  });

  it('prazo: sem prazo fatal, o sistema calcula; confere datas, executor e compromisso', async () => {
    const p = await post<Prazo>('prazos', {
      processoId: ids.processo,
      dataInicial: '2026-11-12',
      dias: 15,
      executorId,
      compromissoId: ids.compromisso,
      prazoDesejado: '2026-12-01',
    });
    expect(p.prazoFatal).toBe('2026-12-04');
    expect(p.executor).toBe('executor');
    expect(p.compromisso).toBe('Contestação');
    expect(p.cliente).toBe('Maria Prazo E2E');
    ids.prazoCalculado = p.id;

    const base = { processoId: ids.processo, prazoFatal: '2026-12-04' };
    await post('prazos', { processoId: ids.processo }, 400);
    await post('prazos', { ...base, prazoDesejado: '2026-12-10' }, 400);
    await post('prazos', { ...base, dataInicial: '2026-12-10' }, 400);
    await post('prazos', { ...base, compromissoId: ids.outraTabela }, 400);
    await post(
      'prazos',
      { ...base, executorId: '00000000-0000-4000-8000-000000000000' },
      400,
    );
  });

  it('prazo: situação em aberto, em atraso, em dia e cumprido', async () => {
    const atrasado = await post<Prazo>('prazos', {
      processoId: ids.processo,
      prazoFatal: diaRelativo(-3),
    });
    const emDia = await post<Prazo>('prazos', {
      processoId: ids.processo,
      prazoFatal: diaRelativo(10),
      executorId,
    });
    expect(atrasado.atrasado).toBe(true);
    expect(emDia.atrasado).toBe(false);

    const idsDe = async (situacao: string) =>
      (
        await get<Pagina<Prazo>>('prazos', {
          processoId: ids.processo,
          situacao,
          limit: 100,
        })
      ).data.map((p) => p.id);
    expect(await idsDe('atrasados')).toContain(atrasado.id);
    expect(await idsDe('atrasados')).not.toContain(emDia.id);
    expect(await idsDe('em-dia')).toContain(emDia.id);

    // Cumprir: sai dos abertos; data no futuro é recusada; dá para desfazer.
    const url = `/api/v1/juridico/prazos/${atrasado.id}/cumprimento`;
    await api()
      .patch(url)
      .set(como('admin'))
      .send({ cumprido: true, data: diaRelativo(5) })
      .expect(400);
    const cumprido = corpo<Prazo>(
      await api()
        .patch(url)
        .set(como('admin'))
        .send({ cumprido: true, observacao: 'Protocolado' })
        .expect(200),
    );
    expect(cumprido.cumpridoEm).toBe(diaRelativo(0));
    expect(cumprido.atrasado).toBe(false);
    expect(await idsDe('abertos')).not.toContain(atrasado.id);
    expect(await idsDe('cumpridos')).toContain(atrasado.id);
    await api()
      .patch(url)
      .set(como('admin'))
      .send({ cumprido: false })
      .expect(200);
    expect(await idsDe('atrasados')).toContain(atrasado.id);
  });

  it('prazo: filtros por executor, UF e período, e a Agenda', async () => {
    const rj = await post<Prazo>('prazos', {
      processoId: ids.processoRJ,
      prazoFatal: '2027-02-15',
    });
    const porUf = await get<Pagina<Prazo>>('prazos', {
      uf: 'RJ',
      situacao: 'todos',
    });
    expect(porUf.data.map((p) => p.id)).toEqual([rj.id]);

    const doExecutor = await get<Pagina<Prazo>>('prazos', {
      executorId,
      situacao: 'todos',
      limit: 100,
    });
    expect(doExecutor.data.length).toBeGreaterThanOrEqual(2);
    expect(doExecutor.data.every((p) => p.executor === 'executor')).toBe(true);

    const periodo = await get<Pagina<Prazo>>('prazos', {
      de: '2027-02-01',
      ate: '2027-02-28',
      situacao: 'todos',
    });
    expect(periodo.data.map((p) => p.id)).toEqual([rj.id]);

    const agenda = await get<Prazo[]>('prazos/agenda', {
      de: '2026-12-01',
      ate: '2026-12-31',
    });
    expect(agenda.map((p) => p.id)).toContain(ids.prazoCalculado);
    expect(agenda.map((p) => p.id)).not.toContain(rj.id);
  });

  it('prazo avisa o executor e os advogados', async () => {
    const r = corpo<{ enviadoPara: string[] }>(
      await api()
        .post(`/api/v1/juridico/prazos/${ids.prazoCalculado}/aviso`)
        .set(como('admin'))
        .send({ executor: true, advogados: true })
        .expect(201),
    );
    const esperado = ['ana@escritorio-e2e.com', 'executor@escritorio-e2e.com'];
    expect(r.enviadoPara.sort()).toEqual(esperado);
    expect(enviados.splice(0).sort()).toEqual(esperado);
  });

  it('outro cliente com Jurídico não vê nem mexe nos andamentos e prazos deste', async () => {
    const outroCli = como('outro');
    const lista = corpo<Pagina<Prazo>>(
      await api()
        .get('/api/v1/juridico/prazos')
        .query({ situacao: 'todos' })
        .set(outroCli)
        .expect(200),
    );
    expect(lista.data).toHaveLength(0);
    await api()
      .get(`/api/v1/juridico/prazos/${ids.prazoCalculado}`)
      .set(outroCli)
      .expect(404);
    await api()
      .patch(`/api/v1/juridico/prazos/${ids.prazoCalculado}/cumprimento`)
      .set(outroCli)
      .send({ cumprido: true })
      .expect(404);
    await api()
      .delete(`/api/v1/juridico/prazos/${ids.prazoCalculado}`)
      .set(outroCli)
      .expect(404);
    await api()
      .get('/api/v1/juridico/andamentos')
      .query({ processoId: ids.processo })
      .set(outroCli)
      .expect(404);
  });

  it('processo excluído: andamentos e prazos saem das listas', async () => {
    await api()
      .delete(`/api/v1/juridico/processos/${ids.processoRJ}`)
      .set(como('admin'))
      .expect(200);
    const porUf = await get<Pagina<Prazo>>('prazos', {
      uf: 'RJ',
      situacao: 'todos',
    });
    expect(porUf.data).toHaveLength(0);
    await get('andamentos', { processoId: ids.processoRJ }, 404);
  });
});
