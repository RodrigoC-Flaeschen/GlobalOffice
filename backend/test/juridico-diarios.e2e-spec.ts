/*
 * Testes de integração das publicações dos Diários (Jurídico, etapa 5).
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

type Publicacao = {
  id: number;
  processoId: number | null;
  status: string;
  lida: boolean;
  cliente: string | null;
  comPrazo: boolean;
  conteudo?: string;
  ocorrencias?: { ocorrencia: string; usuario: string | null }[];
};
type Filas = Record<string, number>;
type Pagina<T> = { data: T[]; pagination: { total: number } };

d('Jurídico: publicações dos Diários (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docJur = randomDoc();
  const docFin = randomDoc();
  const docOutro = randomDoc();
  const docSemDiarios = randomDoc();
  let jur: string;
  let fin: string;
  let outro: string;
  let semDiarios: string;
  const tokens: Record<string, string> = {};
  const ids: Record<string, number> = {};
  let usuarioId: string;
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
      if (modulo === 'juridico' && nome !== 'E2E Diarios Sem')
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active) VALUES ($1, 'juridico', 'diarios', true)`,
          [id],
        );
      return id;
    };
    jur = await novoCliente('E2E Diarios', docJur, 'juridico');
    fin = await novoCliente('E2E Diarios Fin', docFin, 'financeiro');
    outro = await novoCliente('E2E Diarios B', docOutro, 'juridico');
    semDiarios = await novoCliente(
      'E2E Diarios Sem',
      docSemDiarios,
      'juridico',
    );
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro, semDiarios]);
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
    usuarioId = await usuario(jur, 'operador', 'operador');
    await usuario(fin, 'admin', 'gerente');
    await usuario(outro, 'admin', 'gerente');
    await usuario(semDiarios, 'admin', 'gerente');

    const um = async (sql: string, params: unknown[] = []) =>
      (await banco().query(sql, params)).rows[0].id as number;
    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Maria Diário E2E') RETURNING id`,
    );
    ids.advogado = await um(
      `INSERT INTO advogados (nome, oab, email_notif) VALUES ('Dra. Ana E2E', 'SP1', 'ana@escritorio-e2e.com') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf, gestor_id) VALUES ('DJ-1', '0003333-44.2026.8.26.0100', 'SP', $1) RETURNING id`,
      [gestorId],
    );
    await banco().query(
      `INSERT INTO jur_processo_partes (processo_id, polo, pessoa_id, principal) VALUES ($1, 'cliente', $2, true)`,
      [ids.processo, ids.cliente],
    );
    await banco().query(
      `INSERT INTO jur_processo_advogados (processo_id, advogado_id) VALUES ($1, $2)`,
      [ids.processo, ids.advogado],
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
    tokens.semDiarios = await login(docSemDiarios, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [
        jur,
        fin,
        outro,
        semDiarios,
      ]);
      await central.end();
    }
  });

  const patch = async <T>(url: string, dados: object, status = 200) =>
    corpo<T>(
      await api()
        .patch(`/api/v1/juridico/${url}`)
        .set(como('admin'))
        .send(dados)
        .expect(status),
    );
  const nova = (extra: object = {}) => ({
    dataPublicacao: '2026-12-10',
    diario: 'DJE-SP',
    orgao: 'TJSP',
    vara: '1ª Vara Cível',
    advogado: 'Ana E2E',
    conteudo: 'Intimação: manifeste-se o autor em 15 dias.',
    ...extra,
  });

  it('cliente sem Jurídico recebe 403; com o Jurídico entra sem liberar recurso', async () => {
    for (const url of [
      'publicacoes',
      'diarios/config',
      'diarios/listas/destaque',
    ]) {
      await api().get(`/api/v1/juridico/${url}`).set(como('fin')).expect(403);
      // Diários faz parte do Jurídico: não depende de recurso no contrato.
      await api()
        .get(`/api/v1/juridico/${url}`)
        .set(como('semDiarios'))
        .expect(200);
    }
  });

  it('inclui publicação, acha o processo pelo número e não repete o código', async () => {
    const p = await post<Publicacao>(
      'publicacoes',
      nova({ numeroProcesso: '0003333-44.2026.8.26.0100', codigo: 'ROBO-1' }),
    );
    expect(p.processoId).toBe(ids.processo);
    expect(p.cliente).toBe('Maria Diário E2E');
    expect(p.status).toBe('recente');
    expect(p.ocorrencias?.[0].ocorrencia).toBe('Incluída manualmente');
    ids.pub1 = p.id;
    await post('publicacoes', nova({ codigo: 'ROBO-1' }), 409);
    await post('publicacoes', nova({ conteudo: ' ' }), 400);
    await post('publicacoes', nova({ dataPublicacao: '' }), 400);
    const solta = await post<Publicacao>(
      'publicacoes',
      nova({ numeroProcesso: '9999999-99.2026.8.26.0100', orgao: 'TRT2' }),
    );
    expect(solta.processoId).toBeNull();
    ids.pub2 = solta.id;
  });

  it('etapas: analisa, confere e baixa (uma a uma e em bloco), com histórico', async () => {
    let p = await patch<Publicacao>(`publicacoes/${ids.pub1}/status`, {
      status: 'analisada',
    });
    expect(p.status).toBe('analisada');
    p = await patch<Publicacao>(`publicacoes/${ids.pub1}/lida`, { lida: true });
    expect(p.lida).toBe(true);
    expect(p.ocorrencias?.map((o) => o.ocorrencia)).toEqual([
      'Marcada como lida',
      'Marcada como analisada',
      'Incluída manualmente',
    ]);
    const r = await post<{ alteradas: number }>(
      'publicacoes/status',
      {
        ids: [ids.pub1, ids.pub2, 999999],
        status: 'conferida',
      },
      201,
    );
    expect(r.alteradas).toBe(2);
    await post('publicacoes/status', { ids: [], status: 'baixada' }, 400);
    await patch(`publicacoes/${ids.pub1}/status`, { status: 'xyz' }, 400);
    const filas = await get<Filas>('publicacoes/filas');
    expect(filas).toMatchObject({ recentes: 0, conferidas: 2, todas: 2 });
    const conferidas = await get<Pagina<Publicacao>>('publicacoes', {
      fila: 'conferidas',
    });
    expect(conferidas.pagination.total).toBe(2);
  });

  it('prazo lançado pela publicação: fila "Com prazo" e ocorrência', async () => {
    await post('prazos', {
      processoId: ids.processo,
      publicacaoId: ids.pub1,
      prazoFatal: '2027-01-29',
    });
    await post(
      'prazos',
      {
        processoId: ids.processo,
        publicacaoId: 999999,
        prazoFatal: '2027-01-29',
      },
      400,
    );
    const comPrazo = await get<Pagina<Publicacao>>('publicacoes', {
      fila: 'com-prazo',
    });
    expect(comPrazo.data.map((x) => x.id)).toEqual([ids.pub1]);
    expect(comPrazo.data[0].comPrazo).toBe(true);
    const p = await get<Publicacao>(`publicacoes/${ids.pub1}`);
    expect(p.ocorrencias?.[0].ocorrencia).toBe('Prazo lançado');
  });

  it('vincula a publicação solta a um processo e filtra pelo cliente', async () => {
    const p = await patch<Publicacao>(`publicacoes/${ids.pub2}/processo`, {
      processoId: ids.processo,
    });
    expect(p.processoId).toBe(ids.processo);
    const doCliente = await get<Pagina<Publicacao>>('publicacoes', {
      clienteId: ids.cliente,
    });
    expect(doCliente.pagination.total).toBe(2);
    await patch(
      `publicacoes/${ids.pub2}/processo`,
      { processoId: 999999 },
      404,
    );
    await patch(`publicacoes/${ids.pub2}/processo`, { processoId: null });
  });

  it('exceções de órgão e vara escondem publicações; destaques filtram o texto', async () => {
    const ex = await post<{ id: number }>('diarios/listas/excecao-orgao', {
      texto: 'trt2',
    });
    await post('diarios/listas/excecao-orgao', { texto: 'TRT2' }, 409);
    let lista = await get<Pagina<Publicacao>>('publicacoes');
    expect(lista.data.map((x) => x.id)).toEqual([ids.pub1]);
    // Exceção de vara só para outro advogado não esconde.
    await post('diarios/listas/excecao-vara', {
      texto: '1ª Vara Cível',
      advogado: 'Outro Nome',
    });
    expect(
      (await get<Pagina<Publicacao>>('publicacoes')).pagination.total,
    ).toBe(1);
    await api()
      .delete(`/api/v1/juridico/diarios/listas/excecao-orgao/${ex.id}`)
      .set(como('admin'))
      .expect(200);
    lista = await get<Pagina<Publicacao>>('publicacoes');
    expect(lista.pagination.total).toBe(2);
    await post('diarios/listas/destaque', { texto: 'manifeste-se' });
    expect(
      (await get<{ texto: string }[]>('diarios/listas/destaque')).map(
        (d) => d.texto,
      ),
    ).toEqual(['manifeste-se']);
    expect(
      (await get<Pagina<Publicacao>>('publicacoes', { destaque: 'nada disso' }))
        .pagination.total,
    ).toBe(0);
    await post('diarios/listas/outra', { texto: 'x' }, 400);
  });

  it('consulta: totalização diária e opções de filtro', async () => {
    await post(
      'publicacoes',
      nova({ dataPublicacao: '2026-12-11', diario: 'DJEN' }),
    );
    const totais = await get<{ data: string; diario: string; total: number }[]>(
      'publicacoes/totais',
      { de: '2026-12-01' },
    );
    expect(totais).toEqual([
      { data: '2026-12-11', diario: 'DJEN', total: 1 },
      { data: '2026-12-10', diario: 'DJE-SP', total: 2 },
    ]);
    const opcoes = await get<{ diarios: string[] }>('publicacoes/opcoes');
    expect(opcoes.diarios).toEqual(['DJE-SP', 'DJEN']);
  });

  it('encaminha por e-mail para advogados do processo e usuários escolhidos', async () => {
    enviados.length = 0;
    const r = await post<{ enviadoPara: string[] }>(
      `publicacoes/${ids.pub1}/encaminhar`,
      {
        advogados: true,
        usuarios: [usuarioId],
      },
    );
    expect(r.enviadoPara.sort()).toEqual([
      'ana@escritorio-e2e.com',
      'operador@escritorio-e2e.com',
    ]);
    const p = await get<Publicacao>(`publicacoes/${ids.pub1}`);
    expect(p.ocorrencias?.[0].ocorrencia).toBe('Encaminhada por e-mail');
  });

  it('nomes credenciados e configuração dos robôs', async () => {
    const c = await post<{
      id: number;
      nome: string;
      email: string;
      chavesEnvio: string[];
    }>('diarios/credenciados', {
      advogadoId: ids.advogado,
      titular: true,
      chavesEnvio: ['Ana E2E', 'ana e2e', ' '],
    });
    expect(c.nome).toBe('Dra. Ana E2E');
    expect(c.email).toBe('ana@escritorio-e2e.com');
    expect(c.chavesEnvio).toEqual(['Ana E2E']);
    ids.credenciado = c.id;
    await post('diarios/credenciados', { advogadoId: ids.advogado }, 409);
    await post('diarios/credenciados', { advogadoId: 999999 }, 400);

    const padrao = await get<{
      cadastrarProcessos: boolean;
      iaPrazos: boolean;
    }>('diarios/config');
    expect(padrao).toMatchObject({ cadastrarProcessos: true, iaPrazos: false });
    const novo = {
      cadastrarProcessos: false,
      capturaDatajud: true,
      capturaDjen: true,
      chaveBuscaDjen: 'parte',
      iaPrazos: true,
    };
    await api()
      .put('/api/v1/juridico/diarios/config')
      .set(como('admin'))
      .send(novo)
      .expect(200);
    expect(await get('diarios/config')).toMatchObject(novo);
  });

  it('só publicação incluída à mão pode ser excluída', async () => {
    await banco().query(
      `UPDATE jur_publicacoes SET origem = 'robo' WHERE id = $1`,
      [ids.pub2],
    );
    await api()
      .delete(`/api/v1/juridico/publicacoes/${ids.pub2}`)
      .set(como('admin'))
      .expect(400);
    await api()
      .delete(`/api/v1/juridico/publicacoes/${ids.pub1}`)
      .set(como('admin'))
      .expect(200);
    await get(`publicacoes/${ids.pub1}`, {}, 404);
  });

  it('outro cliente com Diários não vê nem mexe nas publicações deste', async () => {
    const outroCli = { Authorization: `Bearer ${tokens.outro}` };
    const lista = corpo<Pagina<Publicacao>>(
      await api().get('/api/v1/juridico/publicacoes').set(outroCli).expect(200),
    );
    expect(lista.pagination.total).toBe(0);
    await api()
      .get(`/api/v1/juridico/publicacoes/${ids.pub2}`)
      .set(outroCli)
      .expect(404);
    await api()
      .patch(`/api/v1/juridico/publicacoes/${ids.pub2}/status`)
      .set(outroCli)
      .send({ status: 'baixada' })
      .expect(404);
    await api()
      .post(`/api/v1/juridico/publicacoes/${ids.pub2}/encaminhar`)
      .set(outroCli)
      .send({ email: 'x@y.com' })
      .expect(404);
    const listas = corpo<unknown[]>(
      await api()
        .get('/api/v1/juridico/diarios/listas/excecao-vara')
        .set(outroCli)
        .expect(200),
    );
    expect(listas).toHaveLength(0);
    // Nomes credenciados e configuração dos robôs também são de cada cliente.
    const credenciados = corpo<unknown[]>(
      await api()
        .get('/api/v1/juridico/diarios/credenciados')
        .set(outroCli)
        .expect(200),
    );
    expect(credenciados).toHaveLength(0);
    await api()
      .put(`/api/v1/juridico/diarios/credenciados/${ids.credenciado}`)
      .set(outroCli)
      .send({ titular: false })
      .expect(404);
    await api()
      .delete(`/api/v1/juridico/diarios/credenciados/${ids.credenciado}`)
      .set(outroCli)
      .expect(404);
    const config = corpo<{ cadastrarProcessos: boolean; iaPrazos: boolean }>(
      await api()
        .get('/api/v1/juridico/diarios/config')
        .set(outroCli)
        .expect(200),
    );
    expect(config).toMatchObject({ cadastrarProcessos: true, iaPrazos: false });
  });
});
