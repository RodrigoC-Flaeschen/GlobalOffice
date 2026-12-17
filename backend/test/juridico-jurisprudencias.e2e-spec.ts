/*
 * Testes de integração das jurisprudências (Jurídico, etapa 9): registro, pesquisa por
 * listas, datas e palavras na ementa/decisão, acórdão e isolamento entre clientes.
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

type Pagina<T> = { data: T[]; pagination: { total: number } };
type Jurisprudencia = {
  id: number;
  ramoDireito: string | null;
  classeProcesso: string | null;
  orgaoJulgador: string | null;
  relator: string | null;
  dataJulgamento: string | null;
  ementa: string;
  decisao: string | null;
  acordaoNome: string | null;
};

d('Jurídico: Jurisprudências (e2e)', () => {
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
  const url = (u: string) => `/api/v1/juridico/${u}`;
  const post = async <T>(u: string, dados: object, status = 201) =>
    corpo<T>(
      await api().post(url(u)).set(como('admin')).send(dados).expect(status),
    );
  const get = async <T>(u: string, query: object = {}, status = 200) =>
    corpo<T>(
      await api().get(url(u)).query(query).set(como('admin')).expect(status),
    );
  const pesquisar = async (query: object) =>
    (await get<Pagina<Jurisprudencia>>('jurisprudencias', query)).data.map(
      (j) => j.id,
    );
  const item = async (tipo: string, descricao: string) =>
    (
      await bancos[jur].query(
        `INSERT INTO tabelas_itens (tipo, descricao) VALUES ($1, $2) RETURNING id`,
        [tipo, descricao],
      )
    ).rows[0].id as number;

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
    jur = await novoCliente('E2E Jurisp', docJur, ['juridico']);
    fin = await novoCliente('E2E Jurisp Fin', docFin, ['financeiro']);
    outro = await novoCliente('E2E Jurisp B', docOutro, ['juridico']);
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin, outro])
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );
    ids.civil = await item('ramos-direito', 'Direito Civil');
    ids.previdenciario = await item('ramos-direito', 'Direito Previdenciário');
    ids.apelacao = await item('classe-processos', 'Apelação Cível');
    ids.turma = await item('orgao-julgador', '3ª Turma');
    ids.relator = await item('relatores', 'Des. Fulano de Tal');
    ids.materia = await item('materias', 'Matéria não é ramo');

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
    await api().get(url('jurisprudencias')).set(como('fin')).expect(403);
  });

  it('registro: listas de Tabelas, ementa obrigatória e item da lista certa', async () => {
    const j = await post<Jurisprudencia>('jurisprudencias', {
      ramoDireitoId: ids.civil,
      classeProcessoId: ids.apelacao,
      orgaoJulgadorId: ids.turma,
      relatorId: ids.relator,
      dataJulgamento: '2026-03-10',
      dataPublicacao: '2026-03-20',
      publicacao: 'DJe 55/2026',
      ementa:
        'Responsabilidade civil. Dano moral configurado. Indenização devida.',
      decisao: 'Recurso provido por unanimidade.',
    });
    ids.danoMoral = j.id;
    expect(j.ramoDireito).toBe('Direito Civil');
    expect(j.classeProcesso).toBe('Apelação Cível');
    expect(j.orgaoJulgador).toBe('3ª Turma');
    expect(j.relator).toBe('Des. Fulano de Tal');

    ids.inss = (
      await post<Jurisprudencia>('jurisprudencias', {
        ramoDireitoId: ids.previdenciario,
        dataJulgamento: '2025-08-01',
        ementa:
          'Aposentadoria por idade rural. Concessão do benefício pelo INSS.',
        decisao: 'Recurso não provido.',
      })
    ).id;
    ids.urbana = (
      await post<Jurisprudencia>('jurisprudencias', {
        ramoDireitoId: ids.previdenciario,
        dataJulgamento: '2024-02-01',
        ementa:
          'Aposentadoria urbana por tempo de contribuição. Revisão do benefício.',
      })
    ).id;

    await post('jurisprudencias', { ementa: '  ' }, 400);
    await post(
      'jurisprudencias',
      { ementa: 'x', ramoDireitoId: ids.materia },
      400,
    );
  });

  it('pesquisa por listas e datas, mais recentes primeiro', async () => {
    expect(await pesquisar({})).toEqual([ids.danoMoral, ids.inss, ids.urbana]);
    expect(await pesquisar({ ramoDireitoId: ids.previdenciario })).toEqual([
      ids.inss,
      ids.urbana,
    ]);
    expect(
      await pesquisar({
        julgamentoDe: '2025-01-01',
        julgamentoAte: '2025-12-31',
      }),
    ).toEqual([ids.inss]);
    expect(await pesquisar({ publicacao: 'dje 55' })).toEqual([ids.danoMoral]);
    // Pesquisa rápida do Registro: procura na publicação, ementa, decisão e listas.
    expect(await pesquisar({ busca: 'DJE 55' })).toEqual([ids.danoMoral]);
    expect(await pesquisar({ busca: 'aposentadoria' })).toEqual([
      ids.inss,
      ids.urbana,
    ]);
    // Sem diferenciar acentos e maiúsculas; texto longo demais é recusado.
    expect(await pesquisar({ busca: 'INDENIZACAO' })).toEqual([ids.danoMoral]);
    expect(await pesquisar({ busca: 'concessão do beneficio' })).toEqual([
      ids.inss,
    ]);
    await get('jurisprudencias', { busca: 'a'.repeat(201) }, 400);
    expect(
      await pesquisar({ ordem: 'dataJulgamento', direcao: 'asc' }),
    ).toEqual([ids.urbana, ids.inss, ids.danoMoral]);
  });

  it('pesquisa por palavras na ementa e na decisão, sem diferenciar acentos', async () => {
    expect(await pesquisar({ ementaTodas: 'aposentadoria beneficio' })).toEqual(
      [ids.inss, ids.urbana],
    );
    expect(await pesquisar({ ementaTodas: 'aposentadoria rural' })).toEqual([
      ids.inss,
    ]);
    expect(await pesquisar({ ementaQualquer: 'INDENIZACAO revisão' })).toEqual([
      ids.danoMoral,
      ids.urbana,
    ]);
    expect(
      await pesquisar({ ementaTodas: 'aposentadoria', ementaSem: 'rural' }),
    ).toEqual([ids.urbana]);
    expect(await pesquisar({ decisaoTodas: 'provido' })).toEqual([
      ids.danoMoral,
      ids.inss,
    ]);
    // A que não tem decisão também entra em "sem as palavras".
    expect(await pesquisar({ decisaoSem: 'não' })).toEqual([
      ids.danoMoral,
      ids.urbana,
    ]);
  });

  it('alteração e acórdão', async () => {
    const j = corpo<Jurisprudencia>(
      await api()
        .put(url(`jurisprudencias/${ids.urbana}`))
        .set(como('admin'))
        .send({ decisao: 'Sentença mantida.', relatorId: ids.relator })
        .expect(200),
    );
    expect(j.decisao).toBe('Sentença mantida.');
    expect(j.relator).toBe('Des. Fulano de Tal');
    expect(j.ementa).toMatch(/^Aposentadoria urbana/);

    await api()
      .post(url(`jurisprudencias/${ids.urbana}/acordao`))
      .set(como('admin'))
      .attach('arquivo', Buffer.from('%PDF-1.4 acórdão'), 'acordao.pdf')
      .expect(201);
    expect(
      (await get<Jurisprudencia>(`jurisprudencias/${ids.urbana}`)).acordaoNome,
    ).toBe('acordao.pdf');
    const arquivo = await api()
      .get(url(`jurisprudencias/${ids.urbana}/acordao`))
      .set(como('admin'))
      .expect(200);
    expect(arquivo.headers['content-type']).toContain('application/pdf');
    await api()
      .delete(url(`jurisprudencias/${ids.urbana}/acordao`))
      .set(como('admin'))
      .expect(204);
    await get(`jurisprudencias/${ids.urbana}/acordao`, {}, 404);
  });

  it('outro cliente não vê nem mexe nas jurisprudências deste', async () => {
    const o = (m: 'get' | 'put' | 'post' | 'delete', u: string) =>
      api()[m](url(u)).set(como('outro'));
    expect(
      corpo<Pagina<Jurisprudencia>>(
        await o('get', 'jurisprudencias').expect(200),
      ).data,
    ).toEqual([]);
    await o('get', `jurisprudencias/${ids.danoMoral}`).expect(404);
    await o('put', `jurisprudencias/${ids.danoMoral}`)
      .send({ ementa: 'trocada' })
      .expect(404);
    await o('post', `jurisprudencias/${ids.danoMoral}/acordao`)
      .attach('arquivo', Buffer.from('%PDF-1.4'), 'x.pdf')
      .expect(404);
    await o('delete', `jurisprudencias/${ids.danoMoral}`).expect(404);
    expect(
      (await get<Jurisprudencia>(`jurisprudencias/${ids.danoMoral}`)).ementa,
    ).toMatch(/^Responsabilidade civil/);
  });

  it('excluir', async () => {
    await api()
      .delete(url(`jurisprudencias/${ids.danoMoral}`))
      .set(como('admin'))
      .expect(204);
    await get(`jurisprudencias/${ids.danoMoral}`, {}, 404);
    expect(await pesquisar({})).toEqual([ids.inss, ids.urbana]);
  });
});
