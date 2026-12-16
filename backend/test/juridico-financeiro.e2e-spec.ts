/*
 * Testes de integração do financeiro do processo (Jurídico, etapa 7): lançamentos do
 * Financeiro jurídico e acordos com as parcelas geradas no Financeiro.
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
type Lancamentos = {
  processo: { pasta: string; cliente: string | null };
  linhas: {
    id: number;
    tipo: string;
    saldo: number;
    tipoMovimento: string | null;
  }[];
  totais: Record<string, number>;
};
type Parcela = {
  id: number;
  numero: number;
  vencimento: string;
  valor: number;
  paga: boolean;
};
type Acordo = {
  id: number;
  devedor: string | null;
  fase: string | null;
  parcelamento: string;
  temSentenca: boolean;
  parcelas: Parcela[];
  andamentos: { id: number; texto: string }[];
};

d('Jurídico: financeiro do processo e acordos (e2e)', () => {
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
  const banco = () => bancos[jur];
  const url = (u: string) => `/api/v1/juridico/${u}`;
  const post = async <T>(u: string, dados: object, status = 201) =>
    corpo<T>(
      await api().post(url(u)).set(como('admin')).send(dados).expect(status),
    );
  const put = async <T>(u: string, dados: object, status = 200) =>
    corpo<T>(
      await api().put(url(u)).set(como('admin')).send(dados).expect(status),
    );
  const get = async <T>(u: string, query: object = {}, status = 200) =>
    corpo<T>(
      await api().get(url(u)).query(query).set(como('admin')).expect(status),
    );
  const del = (u: string, status = 204, quem = 'admin') =>
    api().delete(url(u)).set(como(quem)).expect(status);
  const um = async (sql: string, params: unknown[] = []) =>
    (await banco().query(sql, params)).rows[0].id as number;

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
    // O cliente principal tem Jurídico e Financeiro (gera boletos). O "outro" tem só o
    // Jurídico: o acordo registra as parcelas, mas não gera boletos.
    jur = await novoCliente('E2E Acordos', docJur, ['juridico', 'financeiro']);
    fin = await novoCliente('E2E Acordos Fin', docFin, ['financeiro']);
    outro = await novoCliente('E2E Acordos B', docOutro, ['juridico']);
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    const usuario = async (id: string) =>
      (
        await bancos[id].query(
          `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller, email)
           VALUES ('admin', 'admin', $1, 'gerente', true, false, 'admin@escritorio-e2e.com') RETURNING id`,
          [hash],
        )
      ).rows[0].id as string;
    const admin = await usuario(jur);
    await usuario(fin);
    await usuario(outro);
    process.env.E2E_ADMIN_ID = admin;

    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Maria Acordo E2E') RETURNING id`,
    );
    ids.devedor = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pj', 'Empresa Devedora E2E') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf) VALUES ('AC-1', '0005555-66.2026.8.26.0100', 'SP') RETURNING id`,
    );
    await banco().query(
      `INSERT INTO jur_processo_partes (processo_id, polo, pessoa_id, principal) VALUES ($1, 'cliente', $2, true)`,
      [ids.processo, ids.cliente],
    );
    const item = (tipo: string, descricao: string) =>
      um(
        `INSERT INTO tabelas_itens (tipo, descricao) VALUES ($1, $2) RETURNING id`,
        [tipo, descricao],
      );
    ids.fase = await item('fases-acordo', 'Negociação');
    ids.situacao = await item('situacoes-acordo', 'Em andamento');
    ids.boleto = await item('opcoes-pagamento', 'Boleto bancário');
    ids.pix = await item('opcoes-pagamento', 'PIX');
    ids.custas = await item('tipos-movimento', 'Custas');
    ids.outroTipo = await item('tipos-audiencia', 'Conciliação');
    ids.servico = await um(
      `INSERT INTO servicos (descricao, valor) VALUES ('Acordo judicial E2E', 0) RETURNING id`,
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
      await apagarBancosDosClientes(central, bancos, [jur, fin, outro]);
      await central.end();
    }
  });

  it('cliente sem Jurídico recebe 403', async () => {
    for (const u of [
      'acordos',
      'acordos/opcoes',
      `lancamentos?processoId=${ids.processo}`,
    ])
      await api().get(url(u)).set(como('fin')).expect(403);
  });

  it('lançamentos: saldo realizado linha a linha, totais e validações', async () => {
    const base = { processoId: ids.processo, tipoMovimentoId: ids.custas };
    const custas = await post<{ id: number }>('lancamentos', {
      ...base,
      tipo: 'D',
      dataPrevista: '2026-11-01',
      valorPrevisto: 100,
      dataRealizado: '2026-11-03',
      valorRealizado: 90,
      dataAutorizacao: '2026-11-02',
      autorizadoPor: process.env.E2E_ADMIN_ID,
    });
    await post('lancamentos', {
      ...base,
      tipo: 'C',
      dataPrevista: '2026-11-10',
      valorPrevisto: 500,
      dataRealizado: '2026-11-12',
      valorRealizado: 500,
    });
    const previsto = await post<{ id: number }>('lancamentos', {
      ...base,
      tipo: 'D',
      dataPrevista: '2026-12-01',
      valorPrevisto: 50,
    });
    await post(
      'lancamentos',
      {
        ...base,
        tipo: 'D',
        dataPrevista: '2026-12-01',
        valorPrevisto: 1,
        valorRealizado: 1,
      },
      400,
    );
    await post(
      'lancamentos',
      {
        ...base,
        tipoMovimentoId: ids.outroTipo,
        tipo: 'D',
        dataPrevista: '2026-12-01',
        valorPrevisto: 1,
      },
      400,
    );
    await post(
      'lancamentos',
      { ...base, tipo: 'X', dataPrevista: '2026-12-01', valorPrevisto: 1 },
      400,
    );
    await post(
      'lancamentos',
      {
        ...base,
        processoId: 999999,
        tipo: 'D',
        dataPrevista: '2026-12-01',
        valorPrevisto: 1,
      },
      404,
    );

    let l = await get<Lancamentos>('lancamentos', { processoId: ids.processo });
    expect(l.processo.cliente).toBe('Maria Acordo E2E');
    expect(l.linhas.map((x) => x.saldo)).toEqual([-90, 410, 410]);
    expect(l.linhas[0].tipoMovimento).toBe('Custas');
    expect(l.totais).toEqual({
      debitoPrevisto: 150,
      creditoPrevisto: 500,
      debitoRealizado: 90,
      creditoRealizado: 500,
      saldo: 410,
    });

    await put(`lancamentos/${previsto.id}`, {
      dataRealizado: '2026-12-02',
      valorRealizado: 60,
    });
    await del(`lancamentos/${custas.id}`);
    await del(`lancamentos/${custas.id}`, 404);
    l = await get<Lancamentos>('lancamentos', { processoId: ids.processo });
    expect(l.linhas.map((x) => x.saldo)).toEqual([500, 440]);
    expect(l.totais.saldo).toBe(440);
  });

  const condicoes = {
    entradaData: '2030-01-05',
    entradaValor: 1000,
    parcelamentos: [{ qtd: 3, valor: 500, primeiroVencimento: '2030-02-10' }],
  };

  const receitas = async () =>
    (
      await banco().query(
        `SELECT r.id, r.cliente_id AS "clienteId", r.total_liquido::float AS total, r.deleted_at AS "apagada",
                (SELECT count(*)::int FROM fin_receitas_parcelas x WHERE x.receita_id = r.id AND x.deleted_at IS NULL) AS parcelas
           FROM fin_receitas r ORDER BY r.id`,
      )
    ).rows as {
      id: number;
      clienteId: number;
      total: number;
      apagada: Date | null;
      parcelas: number;
    }[];
  const boletosAtivos = async () =>
    (
      await banco().query(
        `SELECT valor::float AS valor, vencimento FROM fin_boletos WHERE deleted_at IS NULL ORDER BY vencimento`,
      )
    ).rows as { valor: number }[];

  it('acordo gera a receita e os boletos no Financeiro e acompanha os pagamentos', async () => {
    const opcoes =
      await get<Record<string, { id: number; descricao: string }[]>>(
        'acordos/opcoes',
      );
    expect(opcoes.fases.map((x) => x.descricao)).toEqual(['Negociação']);
    expect(opcoes.formas.map((x) => x.descricao)).toEqual([
      'Boleto bancário',
      'PIX',
    ]);
    expect(opcoes.servicos.map((x) => x.descricao)).toContain(
      'Acordo judicial E2E',
    );

    await post(
      'acordos',
      {
        processoId: ids.processo,
        dataRegistro: '2026-12-16',
        faseId: ids.situacao,
      },
      400,
    );
    await post(
      'acordos',
      {
        processoId: ids.processo,
        dataRegistro: '2026-12-16',
        devedorId: 999999,
      },
      400,
    );
    await post(
      'acordos',
      {
        processoId: ids.processo,
        dataRegistro: '2026-12-16',
        parcelamentos: [{}, {}, {}, {}],
      },
      400,
    );

    const acordo = await post<Acordo>('acordos', {
      processoId: ids.processo,
      devedorId: ids.devedor,
      dataRegistro: '2026-12-16',
      valorInicial: 3000,
      valorLimite: 2500,
      faseId: ids.fase,
      situacaoId: ids.situacao,
      ...condicoes,
      servicoId: ids.servico,
      formaPagamentoId: ids.boleto,
    });
    ids.acordo = acordo.id;
    expect(acordo.devedor).toBe('Empresa Devedora E2E');
    expect(acordo.parcelamento).toBe('Em aberto');
    expect(acordo.parcelas.map((p) => [p.vencimento, p.valor])).toEqual([
      ['2030-01-05', 1000],
      ['2030-02-10', 500],
      ['2030-03-10', 500],
      ['2030-04-10', 500],
    ]);
    let r = await receitas();
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      clienteId: ids.devedor,
      total: 2500,
      apagada: null,
      parcelas: 4,
    });
    expect((await boletosAtivos()).map((b) => b.valor)).toEqual([
      1000, 500, 500, 500,
    ]);

    const lista = await get<Pagina<Acordo>>('acordos', {
      homologacao: 'em-andamento',
    });
    expect(lista.data.map((a) => a.id)).toEqual([acordo.id]);
    expect(
      (await get<Pagina<Acordo>>('acordos', { homologacao: 'homologados' }))
        .data,
    ).toEqual([]);
    expect(
      (await get<Pagina<Acordo>>('acordos', { busca: 'devedora' })).pagination
        .total,
    ).toBe(1);

    // Paga a entrada: a lista e as parcelas mostram, e o parcelamento não pode mais mudar.
    const entrada = acordo.parcelas[0];
    await post(`acordos/${acordo.id}/parcelas/${entrada.id}/pagamento`, {
      dataRecebimento: '2026-12-20',
      valorRecebido: 1000,
    });
    const pagas = await get<{ parcelas: Parcela[]; situacao: string }>(
      `acordos/${acordo.id}/parcelas`,
    );
    expect(pagas.parcelas.filter((p) => p.paga).map((p) => p.id)).toEqual([
      entrada.id,
    ]);
    expect(pagas.situacao).toBe('Em aberto');
    await put(
      `acordos/${acordo.id}`,
      {
        parcelamentos: [
          { qtd: 2, valor: 750, primeiroVencimento: '2030-02-10' },
        ],
      },
      409,
    );
    await put(`acordos/${acordo.id}`, {
      observacoes: 'Pagamento da entrada confirmado',
      dataHomologacao: '2026-12-18',
      valorHomologado: 2500,
    });
    await del(`acordos/${acordo.id}`, 409);
    expect((await receitas())[0].parcelas).toBe(4);
    expect(
      (await get<Pagina<Acordo>>('acordos', { homologacao: 'homologados' }))
        .data,
    ).toHaveLength(1);

    // Estorna e muda o parcelamento: a receita e os boletos são refeitos.
    await api()
      .delete(url(`acordos/${acordo.id}/parcelas/${entrada.id}/pagamento`))
      .set(como('admin'))
      .expect(200);
    await api()
      .delete(url(`acordos/${acordo.id}/parcelas/${entrada.id}/pagamento`))
      .set(como('admin'))
      .expect(409);
    const novo = await put<Acordo>(`acordos/${acordo.id}`, {
      entradaValor: null,
      entradaData: null,
      parcelamentos: [
        { qtd: 2, valor: 1250, primeiroVencimento: '2030-02-10' },
      ],
    });
    expect(novo.parcelas.map((p) => p.valor)).toEqual([1250, 1250]);
    r = await receitas();
    // A receita antiga fica apagada; a nova tem as 2 parcelas.
    expect(r.map((x) => [x.apagada !== null, x.parcelas])).toEqual([
      [true, 4],
      [false, 2],
    ]);
    expect((await boletosAtivos()).map((b) => b.valor)).toEqual([1250, 1250]);

    // Forma PIX: sem boletos.
    await put(`acordos/${acordo.id}`, {
      formaPagamentoId: ids.pix,
      parcelamentos: [
        { qtd: 1, valor: 2500, primeiroVencimento: '2030-02-10' },
      ],
    });
    expect(await boletosAtivos()).toEqual([]);
  });

  it('andamentos e sentença do acordo', async () => {
    await post(
      `acordos/${ids.acordo}/andamentos`,
      { data: '2026-12-17', texto: ' ' },
      400,
    );
    const andamentos = await post<{ id: number; texto: string }[]>(
      `acordos/${ids.acordo}/andamentos`,
      {
        data: '2026-12-17',
        texto: 'Proposta enviada ao devedor.',
      },
    );
    expect(andamentos.map((a) => a.texto)).toEqual([
      'Proposta enviada ao devedor.',
    ]);

    await api()
      .post(url(`acordos/${ids.acordo}/sentenca`))
      .set(como('admin'))
      .attach(
        'arquivo',
        Buffer.from('%PDF-1.4 sentença de teste'),
        'sentenca.pdf',
      )
      .expect(201);
    const a = await get<Acordo>(`acordos/${ids.acordo}`);
    expect(a.temSentenca).toBe(true);
    expect(a.andamentos).toHaveLength(1);
    const arquivo = await api()
      .get(url(`acordos/${ids.acordo}/sentenca`))
      .set(como('admin'))
      .expect(200);
    expect(arquivo.headers['content-type']).toContain('application/pdf');
    await del(`acordos/${ids.acordo}/sentenca`);
    await api()
      .get(url(`acordos/${ids.acordo}/sentenca`))
      .set(como('admin'))
      .expect(404);
    await del(`acordos/${ids.acordo}/andamentos/${andamentos[0].id}`);
  });

  it('outro cliente não vê nem mexe nos acordos e lançamentos deste', async () => {
    const o = (m: 'get' | 'put' | 'post' | 'delete', u: string) =>
      api()[m](url(u)).set(como('outro'));
    expect(
      corpo<Pagina<Acordo>>(await o('get', 'acordos').expect(200)).data,
    ).toEqual([]);
    await o('get', `acordos/${ids.acordo}`).expect(404);
    await o('put', `acordos/${ids.acordo}`)
      .send({ observacoes: 'x' })
      .expect(404);
    await o('delete', `acordos/${ids.acordo}`).expect(404);
    await o('get', `acordos/${ids.acordo}/parcelas`).expect(404);
    await o('post', `acordos/${ids.acordo}/andamentos`)
      .send({ data: '2026-12-17', texto: 'x' })
      .expect(404);
    await o('get', `lancamentos?processoId=${ids.processo}`).expect(404);
    expect((await get<Acordo>(`acordos/${ids.acordo}`)).id).toBe(ids.acordo);
  });

  it('cliente só com Jurídico registra as parcelas, sem gerar boletos', async () => {
    const b = bancos[outro];
    const id = async (sql: string) => (await b.query(sql)).rows[0].id as number;
    const processo = await id(
      `INSERT INTO jur_processos (pasta) VALUES ('B-1') RETURNING id`,
    );
    const boleto = await id(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('opcoes-pagamento', 'Boleto bancário') RETURNING id`,
    );
    const acordo = corpo<Acordo>(
      await api()
        .post(url('acordos'))
        .set(como('outro'))
        .send({
          processoId: processo,
          dataRegistro: '2026-12-16',
          formaPagamentoId: boleto,
          parcelamentos: [
            { qtd: 2, valor: 100, primeiroVencimento: '2030-01-10' },
          ],
        })
        .expect(201),
    );
    expect(acordo.parcelas.map((p) => p.valor)).toEqual([100, 100]);
    const conta = async (t: string) =>
      (
        await b.query(
          `SELECT count(*)::int AS n FROM ${t} WHERE deleted_at IS NULL`,
        )
      ).rows[0].n as number;
    expect(await conta('fin_receitas')).toBe(1);
    expect(await conta('fin_boletos')).toBe(0);
  });

  it('excluir o acordo apaga a receita e os boletos gerados', async () => {
    await del(`acordos/${ids.acordo}`);
    await get(`acordos/${ids.acordo}`, {}, 404);
    expect((await receitas()).every((x) => x.apagada !== null)).toBe(true);
    expect(await boletosAtivos()).toEqual([]);
  });
});
