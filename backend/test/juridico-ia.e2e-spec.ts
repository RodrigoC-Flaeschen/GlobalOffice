/*
 * Testes de integração da IA no dia a dia do Jurídico (etapa 10): análise de publicação,
 * prazos sugeridos e situação do processo. Recurso anamnese_ia, isolamento entre clientes
 * e cálculo do prazo fatal. A IA é trocada por uma falsa: nenhum teste chama uma IA real.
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
import { IaPerguntasService } from '../src/modules/ia-config/ia-perguntas.service';
import { SISTEMA_PRAZOS } from '../src/modules/juridico/ia/textos';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');
const BASE = '/api/v1/juridico/ia';

d('Jurídico: IA em publicações e processos (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = {
    jur: randomDoc(),
    sem: randomDoc(),
    fin: randomDoc(),
    outro: randomDoc(),
  };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  let publicacao: number;
  let processo: number;
  /** O que a IA falsa recebeu por último e o que ela devolve para os prazos. */
  let recebido = '';
  let respostaPrazos = '';
  const perguntar = jest.fn(
    (_provedor: string, sistema: string, pergunta: string) => {
      recebido = pergunta;
      return Promise.resolve(
        sistema === SISTEMA_PRAZOS ? respostaPrazos : 'Resposta da IA falsa.',
      );
    },
  );

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;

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
      modulo: string,
      ia: boolean,
    ) => {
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
      if (ia)
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active)
           VALUES ($1, 'juridico', 'anamnese_ia', true), ($1, 'juridico', 'diarios', true)`,
          [id],
        );
      return id;
    };
    ids.jur = await novoCliente('E2E IA Jur', docs.jur, 'juridico', true);
    ids.sem = await novoCliente('E2E IA Sem', docs.sem, 'juridico', false);
    ids.fin = await novoCliente('E2E IA Fin', docs.fin, 'financeiro', false);
    ids.outro = await novoCliente('E2E IA B', docs.outro, 'juridico', true);
    bancos = await criarBancosDosClientes(DB!, Object.values(ids));
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of Object.values(ids))
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );
    const b = bancos[ids.jur];
    // Calendário sem feriados: o cálculo do prazo fica previsível.
    await b.query(`DELETE FROM eventos`);
    processo = (
      await b.query(
        `INSERT INTO jur_processos (pasta, numero, objeto)
         VALUES ('IA-001', '0700001-11.2026.8.07.0001', 'Cobrança de aluguéis') RETURNING id`,
      )
    ).rows[0].id as number;
    await b.query(
      `INSERT INTO jur_andamentos (processo_id, data, andamento, despacho)
       VALUES ($1, '2026-03-01', 'Juntada de contestação', 'Vista ao autor')`,
      [processo],
    );
    publicacao = (
      await b.query(
        `INSERT INTO jur_publicacoes (processo_id, data_publicacao, conteudo)
         VALUES ($1, '2026-03-02', 'Intime-se o autor para réplica no prazo legal.') RETURNING id`,
        [processo],
      )
    ).rows[0].id as number;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(IaPerguntasService)
      .useValue({
        perguntar,
        disponiveis: () => Promise.resolve([]),
      })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    for (const [quem, doc] of Object.entries(docs))
      tokens[quem] = corpo<{ accessToken: string }>(
        await api()
          .post('/api/v1/auth/login')
          .send({ cnpj: doc, login: 'admin', password: SENHA })
          .expect(200),
      ).accessToken;
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('sem o Jurídico recebe 403; com o Jurídico entra sem liberar recurso', async () => {
    for (const quem of ['fin', 'sem'])
      for (const url of [
        `${BASE}/publicacoes/1/consultar`,
        `${BASE}/publicacoes/1/prazos/consultar`,
        `${BASE}/processos/1/consultar`,
      ])
        await api()
          .post(url)
          .set(como(quem))
          .send({ provedor: 'claude' })
          // A IA faz parte do Jurídico: o cliente sem recurso ligado passa pela
          // proteção de módulo e para na conferência da requisição (400) ou do
          // registro, que não existe no banco dele (404), antes de perguntar à IA.
          .expect((r) =>
            expect(quem === 'fin' ? [403] : [400, 404]).toContain(r.status),
          );
    expect(perguntar).not.toHaveBeenCalled();
  });

  it('analisa a publicação com a pergunta do advogado', async () => {
    const r = corpo<{ resposta: string }>(
      await api()
        .post(`${BASE}/publicacoes/${publicacao}/consultar`)
        .set(como('jur'))
        .send({ provedor: 'claude', pergunta: 'Qual o prazo?' })
        .expect(200),
    );
    expect(r.resposta).toBe('Resposta da IA falsa.');
    expect(recebido).toContain('Intime-se o autor para réplica');
    expect(recebido).toContain('- Data da publicação: 02/03/2026');
    expect(recebido).toContain('# Pergunta\nQual o prazo?');
    // Sem pergunta, vai a padrão; IA desconhecida é recusada.
    await api()
      .post(`${BASE}/publicacoes/${publicacao}/consultar`)
      .set(como('jur'))
      .send({ provedor: 'gemini' })
      .expect(200);
    expect(recebido).toContain('Resuma esta publicação');
    await api()
      .post(`${BASE}/publicacoes/${publicacao}/consultar`)
      .set(como('jur'))
      .send({ provedor: 'outra' })
      .expect(400);
  });

  it('outro cliente não enxerga a publicação nem o processo', async () => {
    const chamadas = perguntar.mock.calls.length;
    for (const url of [
      `${BASE}/publicacoes/${publicacao}/consultar`,
      `${BASE}/processos/${processo}/consultar`,
    ])
      await api()
        .post(url)
        .set(como('outro'))
        .send({ provedor: 'claude' })
        .expect(404);
    expect(perguntar.mock.calls.length).toBe(chamadas);
  });

  it('sugere prazos só com a opção ligada e calcula o prazo fatal', async () => {
    const url = `${BASE}/publicacoes/${publicacao}/prazos/consultar`;
    await bancos[ids.jur].query(
      `INSERT INTO jur_diarios_config (id, ia_prazos) VALUES (1, false)
       ON CONFLICT (id) DO UPDATE SET ia_prazos = false`,
    );
    const desligada = await api()
      .post(url)
      .set(como('jur'))
      .send({ provedor: 'claude' })
      .expect(400);
    expect(JSON.stringify(desligada.body)).toContain('está desligada');
    await bancos[ids.jur].query(
      `UPDATE jur_diarios_config SET ia_prazos = true WHERE id = 1`,
    );

    respostaPrazos =
      '[{"descricao":"Réplica","dias":15,"contagem":"uteis","fundamento":"art. 351 do CPC"},' +
      '{"descricao":"Pagamento","dias":5,"contagem":"corridos"}]';
    const r = corpo<{
      dataInicial: string;
      prazos: { descricao: string; prazoFatal: string; contagem: string }[];
    }>(
      await api()
        .post(url)
        .set(como('jur'))
        .send({ provedor: 'claude' })
        .expect(200),
    );
    expect(r.dataInicial).toBe('2026-03-02');
    // 15 dias úteis depois de 02/03/2026 (segunda): 23/03/2026.
    // 5 dias corridos caem no sábado 07/03: passa para segunda, 09/03/2026.
    expect(r.prazos).toEqual([
      expect.objectContaining({
        descricao: 'Réplica',
        prazoFatal: '2026-03-23',
      }),
      expect.objectContaining({
        descricao: 'Pagamento',
        prazoFatal: '2026-03-09',
      }),
    ]);

    respostaPrazos = 'Não encontrei prazos.';
    const ruim = await api()
      .post(url)
      .set(como('jur'))
      .send({ provedor: 'claude' })
      .expect(400);
    expect(JSON.stringify(ruim.body)).toContain('formato esperado');
  });

  it('resume a situação do processo com andamentos e publicações', async () => {
    const r = corpo<{ resposta: string }>(
      await api()
        .post(`${BASE}/processos/${processo}/consultar`)
        .set(como('jur'))
        .send({ provedor: 'chatgpt' })
        .expect(200),
    );
    expect(r.resposta).toBe('Resposta da IA falsa.');
    expect(recebido).toContain('- Pasta: IA-001');
    expect(recebido).toContain('- Objeto da ação: Cobrança de aluguéis');
    expect(recebido).toContain(
      '- 01/03/2026: Juntada de contestação | Despacho: Vista ao autor',
    );
    expect(recebido).toContain('- 02/03/2026: Intime-se o autor para réplica');
    expect(recebido).toContain('Nenhum prazo em aberto.');
    await api()
      .post(`${BASE}/processos/999999/consultar`)
      .set(como('jur'))
      .send({ provedor: 'claude' })
      .expect(404);
  });
});
