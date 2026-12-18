/*
 * Etapa F (parte sem banco): autorização do gerente para alterar o valor de um boleto
 * e cadastro dos planos ASAAS (Financeiro > Configurações > Configurar ASAAS).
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
const randomDoc = () => Array.from({ length: 14 }, () => randomInt(10)).join('');

interface Plano {
  id: number;
  modulo: string;
  modalidade: string;
  servicoDescricao: string | null;
  descricaoComercial: string | null;
}

d('Cobrança e boletos: autorização do gerente e planos ASAAS (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = { fin: randomDoc(), semFin: randomDoc() };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const usuarios: Record<string, string> = {};
  let boletoId = 0;
  let servicoId = 0;

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const banco = () => bancos[ids.fin];
  const login = async (cnpj: string, usuario: string) =>
    corpo<{ accessToken: string }>(
      await api().post('/api/v1/auth/login').send({ cnpj, login: usuario, password: SENHA }).expect(200),
    ).accessToken;
  const valorDoBoleto = async () =>
    Number((await banco().query(`SELECT valor FROM fin_boletos WHERE id = $1`, [boletoId])).rows[0].valor);
  const autorizacoes = async () =>
    (
      await banco().query(
        `SELECT valor_anterior, valor_novo, solicitado_por, autorizado_por
           FROM fin_autorizacoes_gerente WHERE acao = 'boleto-valor' AND referencia_id = $1 ORDER BY id`,
        [boletoId],
      )
    ).rows;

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
    const modulos = { fin: ['financeiro'], semFin: ['administrativo'] } as const;
    for (const quem of Object.keys(modulos) as (keyof typeof modulos)[]) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E Cobrança ${quem}`, docs[quem]],
        )
      ).rows[0].id as string;
      for (const m of modulos[quem])
        await central.query(
          `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
          [id, m],
        );
      ids[quem] = id;
    }
    bancos = await criarBancosDosClientes(DB!, Object.values(ids));
    const hash = await bcrypt.hash(SENHA, 10);
    for (const id of Object.values(ids))
      await bancos[id].query(
        `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ('admin', 'admin', $1, 'gerente', true, false)`,
        [hash],
      );
    const b = banco();
    // Operador que pode editar boletos, mas não vê Configurar ASAAS.
    const perfil = (await b.query(`INSERT INTO profiles (nome) VALUES ('Cobrança') RETURNING id`)).rows[0].id;
    await b.query(
      `INSERT INTO permissions (profile_id, module_code, can_view, can_edit) VALUES ($1, 'boletos-cadastro', true, true)`,
      [perfil],
    );
    const novo = async (nome: string, tipo: string, ativo: boolean, perfilId: number | null) =>
      (
        await b.query(
          `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
           VALUES ($1, $1, $2, $3, $4, $5, false) RETURNING id`,
          [nome, hash, tipo, perfilId, ativo],
        )
      ).rows[0].id as string;
    usuarios.operador = await novo('operador', 'operador', true, perfil);
    usuarios.colega = await novo('colega', 'operador', true, perfil);
    usuarios.inativo = await novo('gerente-inativo', 'gerente', false, null);
    usuarios.bloqueado = await novo('gerente-bloqueio', 'gerente', true, null);
    // Gerente que só existe no banco de outro cliente.
    await bancos[ids.semFin].query(
      `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
       VALUES ('gerente-outro', 'gerente-outro', $1, 'gerente', true, false)`,
      [hash],
    );
    usuarios.admin = (await b.query(`SELECT id FROM users WHERE login = 'admin'`)).rows[0].id;
    boletoId = (
      await b.query(
        `INSERT INTO fin_boletos (data_emissao, cliente_nome, valor, vencimento) VALUES (now(), 'Cliente E2E', 150, now()) RETURNING id`,
      )
    ).rows[0].id;
    servicoId = (
      await b.query(`INSERT INTO servicos (descricao, valor) VALUES ('Mensalidade Jurídico', 199.9) RETURNING id`)
    ).rows[0].id;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.admin = await login(docs.fin, 'admin');
    tokens.operador = await login(docs.fin, 'operador');
    tokens.semFin = await login(docs.semFin, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  const editar = (quem: string, body: Record<string, unknown>) =>
    api().put(`/api/v1/financeiro/boletos/${boletoId}`).set(como(quem)).send(body);

  it('operador: alterar outro campo não pede autorização; alterar o valor pede (428)', async () => {
    await editar('operador', { instrucoes: 'Não receber após o vencimento', valor: 150 }).expect(200);
    const res = await editar('operador', { valor: 180 }).expect(428);
    expect(res.body.message).toContain('autorização de um gerente');
    expect(await valorDoBoleto()).toBe(150);
  });

  it('operador: senha errada, gerente inativo ou outro operador não autorizam (403)', async () => {
    await editar('operador', { valor: 180, autorizacao: { login: 'admin', senha: 'errada' } }).expect(403);
    await editar('operador', { valor: 180, autorizacao: { login: 'gerente-inativo', senha: SENHA } }).expect(403);
    await editar('operador', { valor: 180, autorizacao: { login: 'colega', senha: SENHA } }).expect(403);
    await editar('operador', { valor: 180, autorizacao: { login: 'admin' } }).expect(428);
    expect(await valorDoBoleto()).toBe(150);
    expect(await autorizacoes()).toHaveLength(0);
  });

  it('gerente de outro cliente não autoriza (403)', async () => {
    await editar('operador', { valor: 180, autorizacao: { login: 'gerente-outro', senha: SENHA } }).expect(403);
    expect(await valorDoBoleto()).toBe(150);
  });

  it('depois de 10 senhas erradas, a autorização desse gerente fica bloqueada (429)', async () => {
    const tentar = (senha: string) =>
      editar('operador', { valor: 180, autorizacao: { login: 'gerente-bloqueio', senha } });
    for (let i = 0; i < 10; i++) await tentar('errada').expect(403);
    await tentar(SENHA).expect(429);
    expect(await valorDoBoleto()).toBe(150);
  });

  it('operador com login e senha do gerente altera, e a autorização fica registrada', async () => {
    await editar('operador', { valor: 180.5, autorizacao: { login: 'ADMIN', senha: SENHA } }).expect(200);
    expect(await valorDoBoleto()).toBe(180.5);
    expect(await autorizacoes()).toEqual([
      {
        valor_anterior: '150.00',
        valor_novo: '180.50',
        solicitado_por: usuarios.operador,
        autorizado_por: usuarios.admin,
      },
    ]);
  });

  it('gerente altera o valor direto, sem autorização', async () => {
    await editar('admin', { valor: 200 }).expect(200);
    expect(await valorDoBoleto()).toBe(200);
    expect(await autorizacoes()).toHaveLength(1);
  });

  it('Configurar ASAAS: precisa do Financeiro e da permissão da tela', async () => {
    await api().get('/api/v1/financeiro/config/asaas/planos').set(como('semFin')).expect(403);
    await api().get('/api/v1/financeiro/config/asaas/planos').set(como('operador')).expect(403);
    const menu = JSON.stringify(corpo(await api().get('/api/v1/me/menu').set(como('admin')).expect(200)));
    expect(menu).toContain('/financeiro/config/asaas');
  });

  it('Configurar ASAAS: cadastra, lista com o serviço, não repete módulo e modalidade, remove', async () => {
    const url = '/api/v1/financeiro/config/asaas/planos';
    const plano = { modulo: 'juridico', modalidade: 'mensal', servicoId, descricaoComercial: 'Plano Jurídico mensal' };
    const criado = corpo<{ id: number }>(await api().post(url).set(como('admin')).send(plano).expect(201));
    await api().post(url).set(como('admin')).send(plano).expect(409);
    await api().post(url).set(como('admin')).send({ ...plano, modulo: 'outro' }).expect(400);
    await api().post(url).set(como('admin')).send({ ...plano, modalidade: 'anual', servicoId: 999999 }).expect(400);

    const lista = corpo<Plano[]>(await api().get(url).set(como('admin')).expect(200));
    expect(lista).toEqual([
      expect.objectContaining({
        id: criado.id,
        modulo: 'juridico',
        modalidade: 'mensal',
        servicoDescricao: 'Mensalidade Jurídico',
        descricaoComercial: 'Plano Jurídico mensal',
      }),
    ]);

    await api().put(`${url}/${criado.id}`).set(como('admin')).send({ ...plano, modalidade: 'anual' }).expect(200);
    await api().delete(`${url}/${criado.id}`).set(como('admin')).expect(204);
    expect(corpo<Plano[]>(await api().get(url).set(como('admin')).expect(200))).toEqual([]);
    // Depois de removido, o mesmo módulo e modalidade pode ser cadastrado de novo.
    await api().post(url).set(como('admin')).send(plano).expect(201);
  });
});
