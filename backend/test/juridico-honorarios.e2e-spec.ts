/*
 * Testes de integração dos contratos de honorários (Jurídico, etapa 7, parte 2):
 * cadastro, parcelas geradas no Financeiro, êxito automático pela liquidação do
 * processo, boletos só com o Financeiro e isolamento entre clientes.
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
type Parcela = {
  id: number;
  contratoId: number;
  tipo: string;
  vencimento: string;
  valor: number;
  paga: boolean;
  temBoleto: boolean;
  valorRecebido: number | null;
};
type Contrato = {
  id: number;
  numero: string;
  status: string;
  cliente: string;
  tipoContrato: string | null;
  valor: number;
  parcelamento: string;
  temDocumento: boolean;
  processo: { valorLiquidacao: number | null } | null;
  parcelas: Parcela[];
};

d('Jurídico: contratos de honorários (e2e)', () => {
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
  const enviar =
    (m: 'post' | 'put' | 'patch') =>
    async <T>(u: string, dados: object, status = m === 'post' ? 201 : 200) =>
      corpo<T>(
        await api()[m](url(u)).set(como('admin')).send(dados).expect(status),
      );
  const post = enviar('post');
  const put = enviar('put');
  const patch = enviar('patch');
  const get = async <T>(u: string, query: object = {}, status = 200) =>
    corpo<T>(
      await api().get(url(u)).query(query).set(como('admin')).expect(status),
    );
  const del = (u: string, status = 204) =>
    api().delete(url(u)).set(como('admin')).expect(status);
  const sql = async (q: string, params: unknown[] = [], quem = jur) =>
    (await bancos[quem].query(q, params)).rows as Record<string, unknown>[];
  const um = async (q: string, params: unknown[] = []) =>
    (await sql(q, params))[0].id as number;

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
    // Cliente principal com Jurídico e Financeiro; "outro" só com o Jurídico (registra
    // as parcelas, sem boletos); "fin" só com o Financeiro (sem acesso às rotas).
    jur = await novoCliente('E2E Honorários', docJur, [
      'juridico',
      'financeiro',
    ]);
    fin = await novoCliente('E2E Honorários Fin', docFin, ['financeiro']);
    outro = await novoCliente('E2E Honorários B', docOutro, ['juridico']);
    bancos = await criarBancosDosClientes(DB!, [jur, fin, outro]);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of [jur, fin, outro])
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller, email)
         VALUES ('admin', 'admin', $1, 'gerente', true, false, 'admin@escritorio-e2e.com')`,
        [hash],
      );

    ids.cliente = await um(
      `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'João Honorários E2E') RETURNING id`,
    );
    ids.processo = await um(
      `INSERT INTO jur_processos (pasta, numero, uf) VALUES ('HN-1', '0007777-88.2026.8.26.0100', 'SP') RETURNING id`,
    );
    ids.civil = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('tipos-contrato', 'Civil') RETURNING id`,
    );
    ids.outroTipo = await um(
      `INSERT INTO tabelas_itens (tipo, descricao) VALUES ('tipos-audiencia', 'Conciliação') RETURNING id`,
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

  const contratoBase = () => ({
    dataContrato: '2026-12-16',
    clienteId: ids.cliente,
    processoId: ids.processo,
    tipoContratoId: ids.civil,
    objeto: 'Ação de cobrança',
    exitoPercentual: 20,
    entradaValor: 1000,
    entradaVencimento: '2030-01-05',
    fixoQtd: 3,
    fixoValor: 500,
    fixoPrimeiroVencimento: '2030-02-10',
    recorrenteDia: 15,
    recorrenteValor: 300,
    recorrenteDe: '2030-01-01',
    recorrenteAte: '2030-02-28',
  });

  it('cliente sem Jurídico recebe 403', async () => {
    for (const u of ['honorarios', 'honorarios/opcoes', 'honorarios/parcelas'])
      await api().get(url(u)).set(como('fin')).expect(403);
  });

  it('cadastro: número automático, validações e filtros', async () => {
    const c = await post<Contrato>('honorarios', contratoBase());
    ids.contrato = c.id;
    expect(c.numero).toBe(String(c.id).padStart(5, '0'));
    expect(c.status).toBe('ativo');
    expect(c.cliente).toBe('João Honorários E2E');
    expect(c.tipoContrato).toBe('Civil');
    // Antes de gerar parcelas, o valor é a entrada + as parcelas fixas.
    expect(c.valor).toBe(2500);
    expect(c.parcelamento).toBe('Sem parcelas');

    await post('honorarios', { dataContrato: '2026-12-16' }, 400);
    await post('honorarios', { ...contratoBase(), fixoValor: null }, 400);
    await post(
      'honorarios',
      { ...contratoBase(), tipoContratoId: ids.outroTipo },
      400,
    );
    await post('honorarios', { ...contratoBase(), numero: c.numero }, 409);

    const outroContrato = await post<Contrato>('honorarios', {
      dataContrato: '2026-12-01',
      clienteId: ids.cliente,
      numero: 'HON-2026/7',
    });
    await patch(`honorarios/${outroContrato.id}/status`, {
      status: 'suspenso',
    });
    const ativos = await get<Pagina<Contrato>>('honorarios', {
      status: 'ativo',
    });
    expect(ativos.data.map((x) => x.id)).toEqual([c.id]);
    const civis = await get<Pagina<Contrato>>('honorarios', {
      tipoContratoId: ids.civil,
    });
    expect(civis.pagination.total).toBe(1);
    const busca = await get<Pagina<Contrato>>('honorarios', {
      busca: 'HON-2026',
    });
    expect(busca.data.map((x) => x.id)).toEqual([outroContrato.id]);
    // Contrato suspenso não gera parcelas.
    await post(`honorarios/${outroContrato.id}/parcelas`, {}, 409);
    await del(`honorarios/${outroContrato.id}`);
  });

  it('gerar parcelas: entrada, fixas e recorrentes no Financeiro; de novo só o que falta', async () => {
    const r = await post<{ criadas: number; contrato: Contrato }>(
      `honorarios/${ids.contrato}/parcelas`,
      {},
    );
    expect(r.criadas).toBe(6);
    expect(
      r.contrato.parcelas.map((p) => [p.tipo, p.vencimento, p.valor]),
    ).toEqual([
      ['entrada', '2030-01-05', 1000],
      ['recorrente', '2030-01-15', 300],
      ['fixa', '2030-02-10', 500],
      ['recorrente', '2030-02-15', 300],
      ['fixa', '2030-03-10', 500],
      ['fixa', '2030-04-10', 500],
    ]);
    expect(r.contrato.valor).toBe(3100);
    expect(r.contrato.parcelamento).toBe('Em aberto');

    const [receita] = await sql(
      `SELECT r.cliente_id AS "clienteId", r.total_liquido::float AS total,
              (SELECT count(*)::int FROM fin_receitas_parcelas x WHERE x.receita_id = r.id AND x.deleted_at IS NULL) AS parcelas
         FROM fin_receitas r WHERE r.deleted_at IS NULL`,
    );
    expect(receita).toEqual({
      clienteId: ids.cliente,
      total: 3100,
      parcelas: 6,
    });

    const de_novo = await post<{ criadas: number }>(
      `honorarios/${ids.contrato}/parcelas`,
      {},
    );
    expect(de_novo.criadas).toBe(0);
  });

  it('o êxito nasce sozinho quando o processo recebe o valor da liquidação', async () => {
    await api()
      .put(url(`processos/${ids.processo}`))
      .set(como('admin'))
      .send({ valorLiquidacao: 10000 })
      .expect(200);
    const c = await get<Contrato>(`honorarios/${ids.contrato}`);
    const exito = c.parcelas.filter((p) => p.tipo === 'exito');
    expect(exito.map((p) => p.valor)).toEqual([2000]);
    expect(c.processo?.valorLiquidacao).toBe(10000);
    // Atualizar o processo de novo não duplica a parcela.
    await api()
      .put(url(`processos/${ids.processo}`))
      .set(como('admin'))
      .send({ valorLiquidacao: 12000 })
      .expect(200);
    expect(
      (await get<Contrato>(`honorarios/${ids.contrato}`)).parcelas.filter(
        (p) => p.tipo === 'exito',
      ),
    ).toHaveLength(1);
  });

  it('parcelas: filtros, editar, quitar, estornar e excluir', async () => {
    const lista = await get<Pagina<Parcela> & { totais: { valor: number } }>(
      'honorarios/parcelas',
      { contratoId: ids.contrato, limit: 100 },
    );
    expect(lista.pagination.total).toBe(7);
    expect(lista.totais.valor).toBe(5100);
    const fixas = await get<Pagina<Parcela>>('honorarios/parcelas', {
      tipo: 'fixa',
    });
    expect(fixas.data).toHaveLength(3);

    const [entrada] = lista.data.filter((p) => p.tipo === 'entrada');
    const editada = await put<Parcela>(`honorarios/parcelas/${entrada.id}`, {
      vencimento: '2030-01-06',
      valor: 1200,
    });
    expect([editada.vencimento, editada.valor]).toEqual(['2030-01-06', 1200]);

    const paga = await post<Parcela>(
      `honorarios/parcelas/${entrada.id}/pagamento`,
      { dataRecebimento: '2026-12-16', valorRecebido: 1200 },
    );
    expect(paga.paga).toBe(true);
    await put(
      `honorarios/parcelas/${entrada.id}`,
      { vencimento: '2030-01-07', valor: 1 },
      409,
    );
    await del(`honorarios/parcelas/${entrada.id}`, 409);
    const quitadas = await get<Pagina<Parcela>>('honorarios/parcelas', {
      situacao: 'quitadas',
    });
    expect(quitadas.data.map((p) => p.id)).toEqual([entrada.id]);
    // Com parcela paga, o contrato não pode ser excluído.
    await del(`honorarios/${ids.contrato}`, 409);

    const estornada = await api()
      .delete(url(`honorarios/parcelas/${entrada.id}/pagamento`))
      .set(como('admin'))
      .expect(200);
    expect(corpo<Parcela>(estornada).paga).toBe(false);

    // Excluir uma parcela: gerar de novo não a recria.
    const ultimaFixa = fixas.data[fixas.data.length - 1];
    await del(`honorarios/parcelas/${ultimaFixa.id}`);
    const r = await post<{ criadas: number; contrato: Contrato }>(
      `honorarios/${ids.contrato}/parcelas`,
      {},
    );
    expect(r.criadas).toBe(0);
    expect(r.contrato.parcelas).toHaveLength(6);
    const [{ total }] = await sql(
      `SELECT total_liquido::float AS total FROM fin_receitas WHERE deleted_at IS NULL`,
    );
    expect(total).toBe(5300 - 500);
  });

  it('boletos: das parcelas em aberto, uma vez só', async () => {
    const r = await post<{ criados: number; contrato: Contrato }>(
      `honorarios/${ids.contrato}/boletos`,
      {},
    );
    expect(r.criados).toBe(6);
    expect(r.contrato.parcelas.every((p) => p.temBoleto)).toBe(true);
    const de_novo = await post<{ criados: number }>(
      `honorarios/${ids.contrato}/boletos`,
      {},
    );
    expect(de_novo.criados).toBe(0);
    await post(
      `honorarios/parcelas/${r.contrato.parcelas[0].id}/boleto`,
      {},
      409,
    );
    // Editar a parcela acerta o boleto.
    const p = r.contrato.parcelas[1];
    await put(`honorarios/parcelas/${p.id}`, {
      vencimento: '2030-01-20',
      valor: 350,
    });
    const [boleto] = await sql(
      `SELECT b.valor::float AS valor, to_char(b.vencimento, 'YYYY-MM-DD') AS vencimento
         FROM fin_boletos b JOIN jur_honorarios_parcelas x ON x.boleto_id = b.id
        WHERE x.receita_parcela_id = $1`,
      [p.id],
    );
    expect(boleto).toEqual({ valor: 350, vencimento: '2030-01-20' });
  });

  it('documento do contrato', async () => {
    await api()
      .post(url(`honorarios/${ids.contrato}/documento`))
      .set(como('admin'))
      .attach('arquivo', Buffer.from('%PDF-1.4 contrato'), 'contrato.pdf')
      .expect(201);
    expect(
      (await get<Contrato>(`honorarios/${ids.contrato}`)).temDocumento,
    ).toBe(true);
    const arquivo = await api()
      .get(url(`honorarios/${ids.contrato}/documento`))
      .set(como('admin'))
      .expect(200);
    expect(arquivo.headers['content-type']).toContain('application/pdf');
    await del(`honorarios/${ids.contrato}/documento`);
    await get(`honorarios/${ids.contrato}/documento`, {}, 404);
  });

  it('outro cliente não vê nem mexe nos contratos deste', async () => {
    const o = (m: 'get' | 'put' | 'post' | 'delete' | 'patch', u: string) =>
      api()[m](url(u)).set(como('outro'));
    expect(
      corpo<Pagina<Contrato>>(await o('get', 'honorarios').expect(200)).data,
    ).toEqual([]);
    expect(
      corpo<Pagina<Parcela>>(await o('get', 'honorarios/parcelas').expect(200))
        .data,
    ).toEqual([]);
    await o('get', `honorarios/${ids.contrato}`).expect(404);
    await o('put', `honorarios/${ids.contrato}`)
      .send({ objeto: 'x' })
      .expect(404);
    await o('patch', `honorarios/${ids.contrato}/status`)
      .send({ status: 'cancelado' })
      .expect(404);
    await o('post', `honorarios/${ids.contrato}/parcelas`).expect(404);
    await o('delete', `honorarios/${ids.contrato}`).expect(404);
    expect((await get<Contrato>(`honorarios/${ids.contrato}`)).status).toBe(
      'ativo',
    );
  });

  it('cliente só com Jurídico registra as parcelas, sem boletos', async () => {
    const pessoa = (
      await sql(
        `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Cliente B') RETURNING id`,
        [],
        outro,
      )
    )[0].id as number;
    const como_outro = (m: 'get' | 'post', u: string) =>
      api()[m](url(u)).set(como('outro'));
    const opcoes = corpo<{ financeiro: boolean }>(
      await como_outro('get', 'honorarios/opcoes').expect(200),
    );
    expect(opcoes.financeiro).toBe(false);
    const c = corpo<Contrato>(
      await como_outro('post', 'honorarios')
        .send({
          dataContrato: '2026-12-16',
          clienteId: pessoa,
          fixoQtd: 2,
          fixoValor: 100,
          fixoPrimeiroVencimento: '2030-01-10',
        })
        .expect(201),
    );
    const r = corpo<{ criadas: number }>(
      await como_outro('post', `honorarios/${c.id}/parcelas`).expect(201),
    );
    expect(r.criadas).toBe(2);
    await como_outro('post', `honorarios/${c.id}/boletos`).expect(403);
    const [{ n }] = await sql(
      `SELECT count(*)::int AS n FROM fin_boletos WHERE deleted_at IS NULL`,
      [],
      outro,
    );
    expect(n).toBe(0);
  });

  it('excluir o contrato apaga a receita e os boletos', async () => {
    await del(`honorarios/${ids.contrato}`);
    await get(`honorarios/${ids.contrato}`, {}, 404);
    const [{ receitas, boletos }] = await sql(
      `SELECT (SELECT count(*)::int FROM fin_receitas WHERE deleted_at IS NULL) AS receitas,
              (SELECT count(*)::int FROM fin_boletos WHERE deleted_at IS NULL) AS boletos`,
    );
    expect([receitas, boletos]).toEqual([0, 0]);
  });
});
