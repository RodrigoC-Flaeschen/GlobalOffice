/*
 * Testes de integração de pré-participantes e tarefas vinculadas (Jurídico, etapa 5).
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

type Pagina<T> = { data: T[]; pagination: { total: number } };
type Participante = {
  id: number;
  nome: string;
  situacao: string;
  destino: string | null;
  processoId: number | null;
  pasta: string | null;
};
type Regra = { id: number; texto: string; fluxo: string | null };

d('Jurídico: pré-participantes e tarefas vinculadas (e2e)', () => {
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
    const novoCliente = async (
      nome: string,
      doc: string,
      modulos: string[],
      diarios: boolean,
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
      if (diarios)
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active) VALUES ($1, 'juridico', 'diarios', true)`,
          [id],
        );
      return id;
    };
    jur = await novoCliente(
      'E2E Participantes',
      docJur,
      ['juridico', 'administrativo'],
      true,
    );
    fin = await novoCliente(
      'E2E Participantes Fin',
      docFin,
      ['financeiro'],
      false,
    );
    // Outro cliente: só Jurídico, sem recurso ligado e sem Administrativo.
    outro = await novoCliente(
      'E2E Participantes B',
      docOutro,
      ['juridico'],
      false,
    );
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
    await usuario(jur, 'admin', 'gerente');
    await usuario(fin, 'admin', 'gerente');
    await usuario(outro, 'admin', 'gerente');

    const um = async (sql: string, params: unknown[] = []) =>
      (await banco().query(sql, params)).rows[0].id as number;
    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Maria Participante E2E') RETURNING id`,
    );
    ids.adverso = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pj', 'Banco Exemplo E2E') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf) VALUES ('PP-1', '0004444-55.2026.8.26.0100', 'SP') RETURNING id`,
    );
    await banco().query(
      `INSERT INTO jur_processo_partes (processo_id, polo, pessoa_id, principal) VALUES ($1, 'cliente', $2, true)`,
      [ids.processo, ids.cliente],
    );
    // Fluxo com duas tarefas (como a tela Fluxo de Tarefas grava).
    ids.fluxo = await um(
      `INSERT INTO fluxos_tarefas (titulo, materia, tarefas_vinculadas)
       VALUES ('Recurso E2E', 'Cível', $1) RETURNING id`,
      [
        JSON.stringify([
          {
            tarefa: 'Preparar contrarrazões',
            executor: 'admin',
            prazoDesejavel: '5',
            prazoFinal: '15',
          },
          { tarefa: 'Revisar peça', prazoFinal: '12' },
        ]),
      ],
    );
    ids.fluxoOutro = (
      await bancos[outro].query(
        `INSERT INTO fluxos_tarefas (titulo, tarefas_vinculadas) VALUES ('Fluxo B', $1) RETURNING id`,
        [JSON.stringify([{ tarefa: 'Algo' }])],
      )
    ).rows[0].id as number;
    ids.processoOutro = (
      await bancos[outro].query(
        `INSERT INTO jur_processos (pasta) VALUES ('PB-1') RETURNING id`,
      )
    ).rows[0].id as number;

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

  const patch = async <T>(url: string, dados: object, status = 200) =>
    corpo<T>(
      await api()
        .patch(`/api/v1/juridico/${url}`)
        .set(como('admin'))
        .send(dados)
        .expect(status),
    );
  const put = (url: string, dados: object, quem = 'admin') =>
    api().put(`/api/v1/juridico/${url}`).set(como(quem)).send(dados);
  const tarefasGeradas = async (b = banco()) =>
    (
      await b.query(
        `SELECT tipo_tarefa AS "tipo", numero_registro AS "registro", cliente_nome AS "cliente",
                prazo, atividade FROM tarefas ORDER BY id`,
      )
    ).rows as {
      tipo: string;
      registro: string | null;
      cliente: string | null;
      prazo: string | null;
      atividade: string;
    }[];

  it('cliente sem Jurídico recebe 403; com Jurídico, as duas telas de tarefas sem liberar recurso', async () => {
    for (const url of [
      'pre-participantes',
      'tarefas-processo',
      'diarios/tarefas',
    ])
      await api().get(`/api/v1/juridico/${url}`).set(como('fin')).expect(403);
    // Diários faz parte do Jurídico: não precisa de recurso ligado no contrato.
    await api()
      .get('/api/v1/juridico/diarios/tarefas')
      .set(como('outro'))
      .expect(200);
    await api()
      .get('/api/v1/juridico/tarefas-processo')
      .set(como('outro'))
      .expect(200);
    await api()
      .get('/api/v1/juridico/pre-participantes')
      .set(como('outro'))
      .expect(200);
  });

  it('tarefas vinculadas: as duas telas mostram as duas fontes, sem repetir', async () => {
    const r = await post<Regra>('diarios/tarefas', {
      texto: 'Contrarrazões',
      fluxoId: ids.fluxo,
      pesquisa: 'exato',
    });
    expect(r.fluxo).toBe('Recurso E2E');
    ids.regraPublicacao = r.id;
    await post(
      'diarios/tarefas',
      { texto: 'contrarrazões', fluxoId: ids.fluxo, pesquisa: 'parcial' },
      409,
    );
    await post(
      'diarios/tarefas',
      { texto: 'x', fluxoId: 999999, pesquisa: 'parcial' },
      400,
    );
    await post(
      'diarios/tarefas',
      { texto: ' ', fluxoId: ids.fluxo, pesquisa: 'parcial' },
      400,
    );
    await post(
      'diarios/tarefas',
      { texto: 'x', fluxoId: ids.fluxo, pesquisa: 'qualquer' },
      400,
    );

    const p = await post<Regra>('tarefas-processo', {
      texto: 'sentença apelação',
      fluxoId: ids.fluxo,
      pesquisa: 'todas',
    });
    ids.regraProcesso = p.id;
    // As duas telas listam as regras das duas fontes, com a fonte de cada uma.
    const lista = await get<(Regra & { origem: string })[]>('tarefas-processo');
    expect(lista.map((x) => [x.id, x.origem]).sort()).toEqual(
      [
        [ids.regraPublicacao, 'publicacao'],
        [p.id, 'processo'],
      ].sort(),
    );
    // O Jurídico lista os fluxos para a escolha, mesmo sem o Administrativo.
    expect(await get<{ titulo: string }[]>('tarefas-processo/fluxos')).toEqual([
      { id: ids.fluxo, titulo: 'Recurso E2E' },
    ]);
    expect(await get<Regra[]>('diarios/tarefas')).toHaveLength(2);
    // A fonte escolhida na tela vale; sem ela, fica a da regra (ou a da tela, se nova).
    const trocada = await post<Regra & { origem: string }>('tarefas-processo', {
      texto: 'embargos',
      fluxoId: ids.fluxo,
      pesquisa: 'parcial',
      origem: 'publicacao',
    });
    expect(trocada.origem).toBe('publicacao');
    await put(`tarefas-processo/${ids.regraPublicacao}`, {
      texto: 'Contrarrazões',
      fluxoId: ids.fluxo,
      pesquisa: 'exato',
    }).expect(200);
    expect(
      (await get<(Regra & { origem: string })[]>('diarios/tarefas')).find(
        (x) => x.id === ids.regraPublicacao,
      )?.origem,
    ).toBe('publicacao');
    await post(
      'diarios/tarefas',
      { texto: 'x', fluxoId: ids.fluxo, pesquisa: 'parcial', origem: 'outra' },
      400,
    );
    await api()
      .delete(`/api/v1/juridico/diarios/tarefas/${trocada.id}`)
      .set(como('admin'))
      .expect(200);
  });

  it('publicação com o texto cria as tarefas do fluxo e registra no histórico', async () => {
    const semTexto = await post<{ id: number }>('publicacoes', {
      dataPublicacao: '2026-12-10',
      conteudo: 'Vistos. Cite-se.',
      numeroProcesso: '0004444-55.2026.8.26.0100',
    });
    expect(await tarefasGeradas()).toHaveLength(0);
    void semTexto;
    // A regra da fonte "andamentos" não dispara com uma publicação.
    await post('publicacoes', {
      dataPublicacao: '2026-12-10',
      conteudo: 'Proferida sentença. Interposta apelação.',
      numeroProcesso: '0004444-55.2026.8.26.0100',
    });
    expect(await tarefasGeradas()).toHaveLength(0);

    const pub = await post<{
      id: number;
      processoId: number;
      ocorrencias: { ocorrencia: string; observacao: string | null }[];
    }>('publicacoes', {
      dataPublicacao: '2026-12-11',
      conteudo:
        'Intime-se a parte para apresentar CONTRARRAZÕES no prazo legal.',
      numeroProcesso: '0004444-55.2026.8.26.0100',
    });
    ids.publicacao = pub.id;
    expect(pub.processoId).toBe(ids.processo);
    const t = await tarefasGeradas();
    expect(t.map((x) => x.tipo)).toEqual([
      'Preparar contrarrazões',
      'Revisar peça',
    ]);
    expect(t[0]).toMatchObject({
      registro: 'PP-1',
      cliente: 'Maria Participante E2E',
    });
    expect(t[0].atividade).toContain('publicação de 11/12/2026');
    expect(t[0].prazo).not.toBeNull();
    const historico = await get<typeof pub>(`publicacoes/${pub.id}`);
    expect(historico.ocorrencias.map((o) => o.ocorrencia)).toContain(
      'Tarefas criadas pelo fluxo',
    );
    expect(
      historico.ocorrencias.find(
        (o) => o.ocorrencia === 'Tarefas criadas pelo fluxo',
      )?.observacao,
    ).toBe('Recurso E2E: 2 tarefas');
  });

  it('andamento com todas as palavras cria as tarefas; sem Administrativo, não cria', async () => {
    await banco().query('DELETE FROM tarefas');
    const sem = corpo<{ tarefas: number }>(
      await api()
        .post('/api/v1/juridico/andamentos')
        .set(como('admin'))
        .send({
          processoId: ids.processo,
          data: '2026-12-12',
          andamento: 'Sentença publicada',
        })
        .expect(201),
    );
    expect(sem.tarefas).toBe(0);
    // A regra da fonte "publicações" não dispara com um andamento.
    const deOutraFonte = corpo<{ tarefas: number }>(
      await api()
        .post('/api/v1/juridico/andamentos')
        .set(como('admin'))
        .send({
          processoId: ids.processo,
          data: '2026-12-12',
          andamento: 'Prazo para contrarrazões',
        })
        .expect(201),
    );
    expect(deOutraFonte.tarefas).toBe(0);
    const com = corpo<{ tarefas: number }>(
      await api()
        .post('/api/v1/juridico/andamentos')
        .set(como('admin'))
        .send({
          processoId: ids.processo,
          data: '2026-12-12',
          andamento: 'Recebida a apelação',
          despacho: 'Mantenho a sentença.',
        })
        .expect(201),
    );
    expect(com.tarefas).toBe(2);
    expect((await tarefasGeradas())[0].atividade).toContain(
      'andamento de 12/12/2026',
    );

    // Outro cliente, só com Jurídico: a regra existe, mas as tarefas não são criadas.
    await api()
      .post('/api/v1/juridico/tarefas-processo')
      .set(como('outro'))
      .send({ texto: 'apelação', fluxoId: ids.fluxoOutro, pesquisa: 'parcial' })
      .expect(201);
    const b = corpo<{ tarefas: number }>(
      await api()
        .post('/api/v1/juridico/andamentos')
        .set(como('outro'))
        .send({
          processoId: ids.processoOutro,
          data: '2026-12-12',
          andamento: 'Apelação recebida',
        })
        .expect(201),
    );
    expect(b.tarefas).toBe(0);
    expect(await tarefasGeradas(bancos[outro])).toHaveLength(0);
  });

  it('pré-participantes: inclui pela publicação e cadastra como cliente, parte contrária e advogados', async () => {
    const novo = (nome: string, extra: object = {}) =>
      post<Participante>('pre-participantes', {
        nome,
        publicacaoId: ids.publicacao,
        ...extra,
      });
    const a = await novo('João Novo Cliente', {
      tipo: 'Requerente',
      documento: '529.982.247-25',
    });
    expect(a.processoId).toBe(ids.processo);
    const b = await novo('Banco Exemplo', { tipo: 'Requerido' });
    const c = await novo('Dr. Pedro Advogado');
    const e = await novo('Dra. Carla Contrária');
    const f = await novo('Nome com erro de leitura');
    await post('pre-participantes', { nome: 'x', publicacaoId: 999999 }, 400);

    const lista = await get<Pagina<Participante>>('pre-participantes');
    expect(lista.pagination.total).toBe(5);
    expect(lista.data[0]).toMatchObject({
      pasta: 'PP-1',
      situacao: 'pendente',
    });

    // Novo cliente: cria a pessoa (com o CPF) e põe no processo.
    const r1 = await post<{ destinoId: number }>(
      `pre-participantes/${a.id}/resolver`,
      { destino: 'cliente' },
    );
    const pessoa = (
      await banco().query(
        `SELECT nome, tipo, cpf_cnpj FROM pessoas WHERE id = $1`,
        [r1.destinoId],
      )
    ).rows[0];
    expect(pessoa).toMatchObject({
      nome: 'João Novo Cliente',
      tipo: 'pf',
      cpf_cnpj: '529.982.247-25',
    });
    // Vínculo com a parte contrária que já existe.
    await post(`pre-participantes/${b.id}/resolver`, {
      destino: 'adverso',
      id: ids.adverso,
    });
    await post(`pre-participantes/${c.id}/resolver`, { destino: 'advogado' });
    await post(`pre-participantes/${e.id}/resolver`, {
      destino: 'advogado-contrario',
    });
    await post(
      `pre-participantes/${e.id}/resolver`,
      { destino: 'cliente' },
      409,
    );
    await post(
      `pre-participantes/${f.id}/resolver`,
      { destino: 'adverso', id: 999999 },
      400,
    );
    await patch(`pre-participantes/${f.id}/descartar`, {});

    const partes = (
      await banco().query(
        `SELECT pe.nome, x.polo FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
          WHERE x.processo_id = $1 ORDER BY x.id`,
        [ids.processo],
      )
    ).rows;
    expect(partes).toEqual([
      { nome: 'Maria Participante E2E', polo: 'cliente' },
      { nome: 'João Novo Cliente', polo: 'cliente' },
      { nome: 'Banco Exemplo E2E', polo: 'contraria' },
    ]);
    const adv = (
      await banco().query(
        `SELECT a.nome FROM jur_processo_advogados x JOIN advogados a ON a.id = x.advogado_id WHERE x.processo_id = $1`,
        [ids.processo],
      )
    ).rows;
    expect(adv).toEqual([{ nome: 'Dr. Pedro Advogado' }]);
    const contrario = (
      await banco().query(
        `SELECT ac.nome FROM jur_processos p JOIN advogados_contrarios ac ON ac.id = p.advogado_contrario_id WHERE p.id = $1`,
        [ids.processo],
      )
    ).rows;
    expect(contrario).toEqual([{ nome: 'Dra. Carla Contrária' }]);

    expect(
      (await get<Pagina<Participante>>('pre-participantes')).pagination.total,
    ).toBe(0);
    const todos = await get<Pagina<Participante>>('pre-participantes', {
      situacao: 'todos',
    });
    expect(todos.pagination.total).toBe(5);
    expect(
      (
        await get<Pagina<Participante>>('pre-participantes', {
          situacao: 'descartado',
        })
      ).data.map((x) => x.nome),
    ).toEqual(['Nome com erro de leitura']);
    ids.participante = f.id;
  });

  it('outro cliente não vê nem mexe nos pré-participantes e tarefas deste', async () => {
    const outroCli = como('outro');
    const lista = corpo<Pagina<Participante>>(
      await api()
        .get('/api/v1/juridico/pre-participantes')
        .query({ situacao: 'todos' })
        .set(outroCli)
        .expect(200),
    );
    expect(lista.pagination.total).toBe(0);
    await api()
      .post(`/api/v1/juridico/pre-participantes/${ids.participante}/resolver`)
      .set(outroCli)
      .send({ destino: 'cliente' })
      .expect(404);
    await put(
      `tarefas-processo/${ids.regraProcesso}`,
      { texto: 'z', fluxoId: ids.fluxoOutro, pesquisa: 'parcial' },
      'outro',
    ).expect(404);
    const regras = corpo<Regra[]>(
      await api()
        .get('/api/v1/juridico/tarefas-processo')
        .set(outroCli)
        .expect(200),
    );
    expect(regras.map((r) => r.texto)).toEqual(['apelação']);
  });
});
