/*
 * Testes de integração de audiências e prepostos (Jurídico, etapa 4).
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

type Audiencia = {
  id: number;
  processoId: number;
  data: string;
  horario: string;
  dataAr: string | null;
  tipo: string | null;
  advogado: string | null;
  preposto: string | null;
  prazoId: number | null;
  realizadaPor: string | null;
  cliente: string | null;
  testemunhas: { nome: string; email: string | null }[];
  aviso?: { enviadoPara: string[]; erro?: string };
};
type Preposto = {
  id: number;
  nome: string;
  cpf: string | null;
  cep: string | null;
};
type Prazo = {
  id: number;
  prazoFatal: string;
  horarioFatal: string | null;
  cumpridoEm: string | null;
  detalhamento: string | null;
};
type Pagina<T> = { data: T[]; pagination: { total: number } };

d('Jurídico: audiências e prepostos (e2e)', () => {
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
  let operadorId: string;
  let gestor: string;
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
    jur = await novoCliente('E2E Audiencias', docJur, 'juridico');
    fin = await novoCliente('E2E Audiencias Fin', docFin, 'financeiro');
    outro = await novoCliente('E2E Audiencias B', docOutro, 'juridico');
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
    operadorId = await usuario(jur, 'operador', 'operador');
    gestor = gestorId;
    await usuario(fin, 'admin', 'gerente');
    await usuario(outro, 'admin', 'gerente');

    const um = async (sql: string, params: unknown[] = []) =>
      (await banco().query(sql, params)).rows[0].id as number;
    ids.tipo = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('tipos-audiencia', 'Conciliação') RETURNING id`,
    );
    ids.outraTabela = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('materias', 'Cível') RETURNING id`,
    );
    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome, email) VALUES ('pf', 'Maria Audiência E2E', 'maria@cliente-e2e.com') RETURNING id`,
    );
    ids.advogado = await um(
      `INSERT INTO advogados (nome, oab, email_notif) VALUES ('Dra. Ana E2E', 'SP1', 'ana@escritorio-e2e.com') RETURNING id`,
    );
    ids.designado = await um(
      `INSERT INTO advogados (nome, oab, email_notif) VALUES ('Dr. Bruno E2E', 'SP2', 'bruno@escritorio-e2e.com') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf, gestor_id) VALUES ('AU-1', '0002222-33.2026.8.26.0100', 'SP', $1) RETURNING id`,
      [gestorId],
    );
    ids.processo2 = await um(
      `INSERT INTO jur_processos (pasta, uf) VALUES ('AU-2', 'RJ') RETURNING id`,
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
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [jur, fin, outro]);
      await central.end();
    }
  });

  const put = async <T>(url: string, dados: object, status = 200) =>
    corpo<T>(
      await api()
        .put(`/api/v1/juridico/${url}`)
        .set(como('admin'))
        .send(dados)
        .expect(status),
    );
  const nova = (extra: object = {}) => ({
    processoId: ids.processo,
    data: diaRelativo(30),
    horario: '14:00',
    tipoId: ids.tipo,
    ...extra,
  });

  it('cliente sem Jurídico recebe 403', async () => {
    for (const url of ['audiencias', 'prepostos'])
      await api().get(`/api/v1/juridico/${url}`).set(como('fin')).expect(403);
    await api()
      .post('/api/v1/juridico/audiencias')
      .set(como('fin'))
      .send({})
      .expect(403);
  });

  it('prepostos: grava CPF só com números, confere dígito e não repete', async () => {
    const p = await post<Preposto>('prepostos', {
      nome: 'Carlos Preposto',
      cpf: '529.982.247-25',
      cep: '01310-100',
      uf: 'SP',
      email: 'carlos@empresa-e2e.com',
    });
    expect(p.cpf).toBe('52998224725');
    expect(p.cep).toBe('01310100');
    ids.preposto = p.id;
    await post('prepostos', { nome: 'Outro', cpf: '52998224725' }, 409);
    await post('prepostos', { nome: 'Errado', cpf: '529.982.247-24' }, 400);
    await post('prepostos', { nome: '  ' }, 400);
    await post('prepostos', { nome: 'X', email: 'nao-e-email' }, 400);

    const busca = await get<Pagina<Preposto>>('prepostos', { busca: '529982' });
    expect(busca.data.map((x) => x.id)).toEqual([p.id]);

    // Excluído, o CPF fica livre para um novo cadastro.
    const tmp = await post<Preposto>('prepostos', {
      nome: 'Temporário',
      cpf: '111.444.777-35',
    });
    await api()
      .delete(`/api/v1/juridico/prepostos/${tmp.id}`)
      .set(como('admin'))
      .expect(200);
    await post('prepostos', { nome: 'Novo', cpf: '11144477735' });
  });

  it('audiência: registra com testemunhas, preposto e advogado designado', async () => {
    const a = await post<Audiencia>(
      'audiencias',
      nova({
        dataAr: diaRelativo(-5),
        horarioAr: '10:00',
        advogadoId: ids.designado,
        operadorId,
        prepostoId: ids.preposto,
        cor: 'azul',
        providencias: 'Levar procuração',
        testemunhas: [
          {
            nome: 'João Testemunha',
            email: 'joao@x-e2e.com',
            telefone: '11999990000',
          },
          { nome: 'joão testemunha' },
          { nome: 'Paula Testemunha' },
        ],
      }),
    );
    expect(a.tipo).toBe('Conciliação');
    expect(a.advogado).toBe('Dr. Bruno E2E');
    expect(a.preposto).toBe('Carlos Preposto');
    expect(a.cliente).toBe('Maria Audiência E2E');
    expect(a.testemunhas.map((t) => t.nome)).toEqual([
      'João Testemunha',
      'Paula Testemunha',
    ]);
    expect(a.prazoId).toBeNull();
    ids.audiencia = a.id;

    // Alterar a lista de testemunhas troca a lista inteira.
    const b = await put<Audiencia>(`audiencias/${a.id}`, {
      testemunhas: [{ nome: 'Paula Testemunha' }],
    });
    expect(b.testemunhas.map((t) => t.nome)).toEqual(['Paula Testemunha']);
    // Sem mandar testemunhas, a lista fica como está.
    const c = await put<Audiencia>(`audiencias/${a.id}`, {
      providencias: 'Nada',
    });
    expect(c.testemunhas).toHaveLength(1);
  });

  it('audiência: recusa dados inválidos', async () => {
    await post('audiencias', nova({ data: undefined }), 400);
    await post('audiencias', nova({ horario: '25:00' }), 400);
    await post('audiencias', nova({ tipoId: ids.outraTabela }), 400);
    await post('audiencias', nova({ dataAr: diaRelativo(31) }), 400);
    await post('audiencias', nova({ advogadoId: 999999 }), 400);
    await post('audiencias', nova({ prepostoId: 999999 }), 400);
    await post(
      'audiencias',
      nova({ operadorId: '00000000-0000-0000-0000-000000000000' }),
      400,
    );
    await post('audiencias', nova({ processoId: 999999 }), 404);
    await post('audiencias', nova({ testemunhas: [{ nome: '' }] }), 400);
    // Só confirma quem realizou depois da data da audiência.
    await post('audiencias', nova({ realizadaPorId: gestor }), 400);
  });

  it('audiência: lança o prazo na data, acompanha alterações e cumpre ao confirmar', async () => {
    const a = await post<Audiencia>(
      'audiencias',
      nova({
        data: diaRelativo(-1),
        horario: '09:15',
        operadorId,
        lancarPrazo: true,
      }),
    );
    expect(a.prazoId).not.toBeNull();
    let prazo = await get<Prazo>(`prazos/${a.prazoId}`);
    expect(prazo.prazoFatal).toBe(diaRelativo(-1));
    expect(prazo.horarioFatal).toBe('09:15');
    expect(prazo.detalhamento).toBe('Audiência: Conciliação');
    expect(prazo.cumpridoEm).toBeNull();

    // Confirmada: o prazo fica cumprido na data da audiência.
    await put(`audiencias/${a.id}`, {
      realizadaPorId: gestor,
      relatorio: 'Acordo proposto',
    });
    prazo = await get<Prazo>(`prazos/${a.prazoId}`);
    expect(prazo.cumpridoEm).toBe(diaRelativo(-1));

    // Retirar o prazo exclui o prazo lançado.
    const sem = await put<Audiencia>(`audiencias/${a.id}`, {
      lancarPrazo: false,
    });
    expect(sem.prazoId).toBeNull();
    await get(`prazos/${a.prazoId}`, {}, 404);

    // Excluir a audiência exclui o prazo que ela lançou.
    const b = await post<Audiencia>('audiencias', nova({ lancarPrazo: true }));
    await api()
      .delete(`/api/v1/juridico/audiencias/${b.id}`)
      .set(como('admin'))
      .expect(200);
    await get(`audiencias/${b.id}`, {}, 404);
    await get(`prazos/${b.prazoId}`, {}, 404);
  });

  it('consulta: filtros por período, AR, advogado, preposto, tipo, situação e Agenda', async () => {
    const outra = await post<Audiencia>(
      'audiencias',
      nova({
        processoId: ids.processo2,
        data: diaRelativo(60),
        horario: '08:00',
      }),
    );
    const idsDe = (p: Pagina<Audiencia>) => p.data.map((x) => x.id);
    expect(
      idsDe(await get('audiencias', { advogadoId: ids.designado })),
    ).toEqual([ids.audiencia]);
    expect(
      idsDe(await get('audiencias', { prepostoId: ids.preposto })),
    ).toEqual([ids.audiencia]);
    expect(
      idsDe(
        await get('audiencias', {
          arDe: diaRelativo(-6),
          arAte: diaRelativo(-4),
        }),
      ),
    ).toEqual([ids.audiencia]);
    expect(idsDe(await get('audiencias', { de: diaRelativo(45) }))).toEqual([
      outra.id,
    ]);
    expect(
      idsDe(await get('audiencias', { processoId: ids.processo2 })),
    ).toEqual([outra.id]);
    expect(idsDe(await get('audiencias', { busca: 'AU-2' }))).toEqual([
      outra.id,
    ]);
    const realizadas = await get<Pagina<Audiencia>>('audiencias', {
      situacao: 'realizadas',
    });
    expect(realizadas.data.every((x) => x.realizadaPor === 'admin')).toBe(true);
    expect(realizadas.data).toHaveLength(1);
    const ordenadas = await get<Pagina<Audiencia>>('audiencias', {
      ordem: 'data',
      direcao: 'desc',
    });
    expect(ordenadas.data[0].id).toBe(outra.id);
    expect(
      (await get<Pagina<Audiencia>>('audiencias', { tipoId: ids.tipo }))
        .pagination.total,
    ).toBe(3);

    const agenda = await get<Audiencia[]>('audiencias/agenda', {
      de: diaRelativo(0),
      ate: diaRelativo(90),
    });
    expect(agenda.map((x) => x.id)).toEqual([ids.audiencia, outra.id]);
    await get(
      'audiencias/agenda',
      { de: diaRelativo(10), ate: diaRelativo(0) },
      400,
    );
  });

  it('audiência avisa advogados, advogado designado e cliente', async () => {
    enviados.length = 0;
    const r = await post<Audiencia['aviso']>(
      `audiencias/${ids.audiencia}/aviso`,
      {
        advogados: true,
        advogadoDesignado: true,
        cliente: true,
      },
    );
    expect(r!.enviadoPara.sort()).toEqual(
      [
        'ana@escritorio-e2e.com',
        'bruno@escritorio-e2e.com',
        'maria@cliente-e2e.com',
      ].sort(),
    );
    expect(enviados).toHaveLength(3);
  });

  it('outro cliente com Jurídico não vê nem mexe nas audiências e prepostos deste', async () => {
    const outroCli = { Authorization: `Bearer ${tokens.outro}` };
    const lista = corpo<Pagina<Audiencia>>(
      await api().get('/api/v1/juridico/audiencias').set(outroCli).expect(200),
    );
    expect(lista.data).toHaveLength(0);
    const prepostos = corpo<Pagina<Preposto>>(
      await api().get('/api/v1/juridico/prepostos').set(outroCli).expect(200),
    );
    expect(prepostos.data).toHaveLength(0);
    await api()
      .get(`/api/v1/juridico/audiencias/${ids.audiencia}`)
      .set(outroCli)
      .expect(404);
    await api()
      .put(`/api/v1/juridico/audiencias/${ids.audiencia}`)
      .set(outroCli)
      .send({ relatorio: 'x' })
      .expect(404);
    await api()
      .delete(`/api/v1/juridico/audiencias/${ids.audiencia}`)
      .set(outroCli)
      .expect(404);
    await api()
      .delete(`/api/v1/juridico/prepostos/${ids.preposto}`)
      .set(outroCli)
      .expect(404);
    // Nem manda o aviso por e-mail de uma audiência deste cliente.
    await api()
      .post(`/api/v1/juridico/audiencias/${ids.audiencia}/aviso`)
      .set(outroCli)
      .send({ advogados: true })
      .expect(404);
    // O mesmo CPF pode existir no outro cliente: cada banco tem o seu cadastro.
    await api()
      .post('/api/v1/juridico/prepostos')
      .set(outroCli)
      .send({ nome: 'Carlos no outro cliente', cpf: '52998224725' })
      .expect(201);
  });

  it('processo excluído: audiências saem das listas', async () => {
    await api()
      .delete(`/api/v1/juridico/processos/${ids.processo2}`)
      .set(como('admin'))
      .expect(200);
    expect(
      (
        await get<Pagina<Audiencia>>('audiencias', {
          processoId: ids.processo2,
        })
      ).data,
    ).toHaveLength(0);
  });
});
