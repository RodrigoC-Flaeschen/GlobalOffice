/*
 * Testes de integração da Anamnese Jurídica (Jurídico, etapa 10): recurso anamnese_ia,
 * conferência dos campos, consultas salvas, isolamento entre clientes e IAs disponíveis
 * (chaves lidas do banco central). Nenhum teste chama uma IA de verdade.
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
const BASE = '/api/v1/juridico/anamnese';
const basicos = {
  posicao: 'Polo ativo',
  area: 'Civil',
  tipoAcao: 'Ação de cobrança',
};

d('Jurídico: Anamnese Jurídica (e2e)', () => {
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
  let cliente: number;
  /** Linha de chave do Claude criada só por este teste (apagada no fim). */
  let criouChaveClaude = false;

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
      anamnese: boolean,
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
      if (anamnese)
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active) VALUES ($1, 'juridico', 'anamnese_ia', true)`,
          [id],
        );
      return id;
    };
    ids.jur = await novoCliente('E2E Anamnese', docs.jur, 'juridico', true);
    ids.sem = await novoCliente(
      'E2E Anamnese Sem',
      docs.sem,
      'juridico',
      false,
    );
    ids.fin = await novoCliente(
      'E2E Anamnese Fin',
      docs.fin,
      'financeiro',
      false,
    );
    ids.outro = await novoCliente(
      'E2E Anamnese B',
      docs.outro,
      'juridico',
      true,
    );
    bancos = await criarBancosDosClientes(DB!, Object.values(ids));
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of Object.values(ids))
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );
    cliente = (
      await bancos[ids.jur].query(
        `INSERT INTO pessoas (tipo, nome) VALUES ('pf', 'Cliente Anamnese') RETURNING id`,
      )
    ).rows[0].id as number;
    // Chave fictícia do Claude no banco central, se ainda não houver uma.
    const r = await central.query(
      `INSERT INTO ia_configs (provider, email, token)
       SELECT 'claude', '', 'chave-ficticia-e2e'
        WHERE NOT EXISTS (SELECT 1 FROM ia_configs WHERE provider = 'claude')`,
    );
    criouChaveClaude = r.rowCount === 1;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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
      if (criouChaveClaude)
        await central.query(`DELETE FROM ia_configs WHERE provider = 'claude'`);
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('sem o Jurídico recebe 403; com o Jurídico entra sem liberar recurso', async () => {
    for (const url of [`${BASE}/campos`, BASE, `${BASE}/ias`]) {
      await api().get(url).set(como('fin')).expect(403);
      // A Anamnese faz parte do Jurídico: não depende de recurso no contrato.
      await api().get(url).set(como('sem')).expect(200);
    }
  });

  it('devolve as 6 abas com os campos', async () => {
    const abas = corpo<{ rotulo: string; campos: { chave: string }[] }[]>(
      await api().get(`${BASE}/campos`).set(como('jur')).expect(200),
    );
    expect(abas.map((a) => a.rotulo)).toEqual([
      'Dados gerais',
      'Partes',
      'Fatos',
      'Estratégia',
      'Provas',
      'Consulta IA',
    ]);
    expect(abas[0].campos.map((c) => c.chave)).toContain('posicao');
  });

  it('confere os campos antes de salvar', async () => {
    const res = await api()
      .post(BASE)
      .set(como('jur'))
      .send({ referencia: 'X', dados: { area: 'Civil', inventado: 'x' } })
      .expect(400);
    const texto = JSON.stringify(res.body);
    expect(texto).toContain('Campo desconhecido: inventado.');
    expect(texto).toContain('Informe: Posição processual.');
  });

  it('salva, recupera, altera e exclui, só no banco do cliente', async () => {
    const salva = corpo<{ id: number; referencia: string; cliente: string }>(
      await api()
        .post(BASE)
        .set(como('jur'))
        .send({
          referencia: '  Cobrança Maria  ',
          clienteId: cliente,
          dados: { ...basicos, narrativa: ' Contrato não pago. ' },
        })
        .expect(201),
    );
    expect(salva).toMatchObject({
      referencia: 'Cobrança Maria',
      cliente: 'Cliente Anamnese',
      dados: { ...basicos, narrativa: 'Contrato não pago.' },
    });
    expect(
      corpo<{ id: number }[]>(
        await api().get(BASE).set(como('jur')).expect(200),
      ).map((a) => a.id),
    ).toEqual([salva.id]);
    expect(
      corpo<unknown[]>(await api().get(BASE).set(como('outro')).expect(200)),
    ).toEqual([]);
    await api().get(`${BASE}/${salva.id}`).set(como('outro')).expect(404);
    await api()
      .put(`${BASE}/${salva.id}`)
      .set(como('outro'))
      .send({ referencia: 'x', dados: basicos })
      .expect(404);

    const alterada = corpo<{ dados: Record<string, string> }>(
      await api()
        .put(`${BASE}/${salva.id}`)
        .set(como('jur'))
        .send({
          referencia: 'Cobrança Maria',
          dados: { ...basicos, urgencia: 'Alta' },
        })
        .expect(200),
    );
    expect(alterada.dados).toEqual({ ...basicos, urgencia: 'Alta' });
    await api().delete(`${BASE}/${salva.id}`).set(como('jur')).expect(204);
    await api().get(`${BASE}/${salva.id}`).set(como('jur')).expect(404);
  });

  it('lista só as IAs com chave no banco central e avisa a que não tem', async () => {
    const ias = corpo<{ provedor: string; nome: string }[]>(
      await api().get(`${BASE}/ias`).set(como('jur')).expect(200),
    );
    expect(ias).toContainEqual({
      provedor: 'claude',
      nome: 'Claude (Anthropic)',
    });
    const semChave = (
      await central.query(
        `SELECT p FROM unnest(ARRAY['chatgpt','gemini']) p
          WHERE NOT EXISTS (SELECT 1 FROM ia_configs WHERE provider = p AND token <> '')`,
      )
    ).rows.map((r: { p: string }) => r.p);
    for (const p of semChave) {
      expect(ias.map((i) => i.provedor)).not.toContain(p);
      const res = await api()
        .post(`${BASE}/consultar`)
        .set(como('jur'))
        .send({ provedor: p, dados: basicos })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('não está configurado');
    }
    // Provedor desconhecido e dados inválidos são recusados antes de chamar a IA.
    await api()
      .post(`${BASE}/consultar`)
      .set(como('jur'))
      .send({ provedor: 'outra', dados: basicos })
      .expect(400);
    await api()
      .post(`${BASE}/consultar`)
      .set(como('jur'))
      .send({ provedor: 'claude', dados: { area: 'Civil' } })
      .expect(400);
  });
});
