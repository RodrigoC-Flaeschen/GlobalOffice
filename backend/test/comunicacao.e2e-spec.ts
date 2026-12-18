/*
 * Etapa G (Comunicação): Global Chat entre usuários do mesmo cliente, quadro
 * societário das empresas e reunião virtual (link na agenda e configuração do ZOOM).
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

interface Contato {
  id: string;
  nome: string;
  naoLidas: number;
}
interface Mensagem {
  id: number;
  deId: string;
  texto: string;
}

d('Comunicação: Global Chat, quadro societário e ZOOM (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = { adm: randomDoc(), outro: randomDoc() };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const usuarios: Record<string, string> = {};
  let empresaId = 0;

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const login = async (cnpj: string, usuario: string) =>
    corpo<{ accessToken: string }>(
      await api().post('/api/v1/auth/login').send({ cnpj, login: usuario, password: SENHA }).expect(200),
    ).accessToken;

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
    const modulos = { adm: ['administrativo'], outro: ['financeiro'] } as const;
    for (const quem of Object.keys(modulos) as (keyof typeof modulos)[]) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E Comunicação ${quem}`, docs[quem]],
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
    const novo = async (banco: string, nome: string, tipo: string, perfilId: number | null = null) =>
      (
        await bancos[banco].query(
          `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
           VALUES ($1, $1, $2, $3, $4, true, false) RETURNING id`,
          [nome, hash, tipo, perfilId],
        )
      ).rows[0].id as string;
    const perfil = (await bancos[ids.adm].query(`INSERT INTO profiles (nome) VALUES ('Só vê') RETURNING id`)).rows[0]
      .id as number;
    await bancos[ids.adm].query(
      `INSERT INTO permissions (profile_id, module_code, can_view) VALUES ($1, 'empresas', true)`,
      [perfil],
    );
    usuarios.ana = await novo(ids.adm, 'ana', 'gerente');
    usuarios.bia = await novo(ids.adm, 'bia', 'operador', perfil);
    usuarios.caio = await novo(ids.adm, 'caio', 'operador', perfil);
    usuarios.outro = await novo(ids.outro, 'outro', 'gerente');
    empresaId = (
      await bancos[ids.adm].query(`INSERT INTO empresas (razao_social) VALUES ('Escritório E2E') RETURNING id`)
    ).rows[0].id as number;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.ana = await login(docs.adm, 'ana');
    tokens.bia = await login(docs.adm, 'bia');
    tokens.caio = await login(docs.adm, 'caio');
    tokens.outro = await login(docs.outro, 'outro');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('Global Chat: mensagem chega, conta como não lida e é marcada ao abrir a conversa', async () => {
    await api().post(`/api/v1/chat/${usuarios.bia}`).set(como('ana')).send({ texto: ' Bom dia, Bia! ' }).expect(201);
    expect(corpo<{ naoLidas: number }>(await api().get('/api/v1/chat/nao-lidas').set(como('bia')).expect(200)).naoLidas).toBe(1);

    const contatos = corpo<Contato[]>(await api().get('/api/v1/chat/contatos').set(como('bia')).expect(200));
    expect(contatos[0]).toMatchObject({ id: usuarios.ana, nome: 'ana', naoLidas: 1 });
    expect(contatos.map((c) => c.id)).not.toContain(usuarios.bia);

    const conversa = corpo<{ mensagens: Mensagem[] }>(
      await api().get(`/api/v1/chat/${usuarios.ana}`).set(como('bia')).expect(200),
    );
    expect(conversa.mensagens).toEqual([expect.objectContaining({ deId: usuarios.ana, texto: 'Bom dia, Bia!' })]);
    expect(corpo<{ naoLidas: number }>(await api().get('/api/v1/chat/nao-lidas').set(como('bia')).expect(200)).naoLidas).toBe(0);
  });

  it('Global Chat: cada um só vê as próprias conversas e não fala com outro cliente', async () => {
    const doCaio = corpo<{ mensagens: Mensagem[] }>(
      await api().get(`/api/v1/chat/${usuarios.ana}`).set(como('caio')).expect(200),
    );
    expect(doCaio.mensagens).toEqual([]);
    // O usuário de outro cliente não existe neste banco.
    await api().post(`/api/v1/chat/${usuarios.outro}`).set(como('ana')).send({ texto: 'oi' }).expect(404);
    await api().post(`/api/v1/chat/${usuarios.ana}`).set(como('ana')).send({ texto: 'oi' }).expect(400);
    await api().post(`/api/v1/chat/${usuarios.bia}`).set(como('ana')).send({ texto: '   ' }).expect(400);
    await api().get('/api/v1/chat/nao-e-uuid').set(como('ana')).expect(400);
  });

  it('Quadro societário: inclui, recusa CPF inválido, DJEN sem e-mail e CPF repetido', async () => {
    const url = `/api/v1/empresas/${empresaId}/socios`;
    const socio = { nome: 'Ana Souza', cpf: '529.982.247-25', email: 'Ana@Escritorio.com', buscarDjen: true };
    const criado = corpo<{ id: number; cpf: string; email: string }>(
      await api().post(url).set(como('ana')).send(socio).expect(201),
    );
    expect(criado).toMatchObject({ cpf: '52998224725', email: 'ana@escritorio.com' });
    await api().post(url).set(como('ana')).send(socio).expect(409);
    await api().post(url).set(como('ana')).send({ ...socio, cpf: '111.111.111-11' }).expect(400);
    await api().post(url).set(como('ana')).send({ nome: 'Sem e-mail', buscarDjen: true }).expect(400);
    // Quem só pode ver Empresas não altera o quadro.
    expect(corpo<unknown[]>(await api().get(url).set(como('bia')).expect(200))).toHaveLength(1);
    await api().post(url).set(como('bia')).send({ nome: 'Outro' }).expect(403);
    await api().delete(`${url}/${criado.id}`).set(como('ana')).expect(204);
    expect(corpo<unknown[]>(await api().get(url).set(como('ana')).expect(200))).toEqual([]);
    await api().get(`/api/v1/empresas/999999/socios`).set(como('ana')).expect(404);
  });

  it('Agenda: o link da reunião só aceita endereço https', async () => {
    const base = { data: '2026-12-20', horaInicio: '09:30', compromisso: 'Reunião', fonte: 'Virtual' };
    await api()
      .post('/api/v1/administrativo/agenda-geral')
      .set(como('ana'))
      .send({ ...base, linkReuniao: 'javascript:alert(1)' })
      .expect(400);
    const item = corpo<{ id: number; linkReuniao: string }>(
      await api()
        .post('/api/v1/administrativo/agenda-geral')
        .set(como('ana'))
        .send({ ...base, linkReuniao: 'https://us02web.zoom.us/j/123' })
        .expect(201),
    );
    expect(item.linkReuniao).toBe('https://us02web.zoom.us/j/123');
  });

  it('ZOOM: precisa do Administrativo, guarda o segredo mascarado e não cria reunião sem configuração', async () => {
    await api().get('/api/v1/administrativo/zoom/config').set(como('outro')).expect(403);
    const reuniao = { topico: 'Reunião', data: '2026-12-20', horaInicio: '09:30' };
    await api().post('/api/v1/administrativo/zoom/reuniao').set(como('ana')).send(reuniao).expect(400);
    await api().put('/api/v1/administrativo/zoom/config').set(como('ana')).send({ ativo: true }).expect(400);

    const cfg = corpo<{ clientSecret: string; ativo: boolean }>(
      await api()
        .put('/api/v1/administrativo/zoom/config')
        .set(como('ana'))
        .send({ accountId: 'conta', clientId: 'cliente', clientSecret: 'segredo-muito-secreto', ativo: false })
        .expect(200),
    );
    expect(cfg.clientSecret).not.toContain('segredo');
    expect(cfg.clientSecret.endsWith('reto')).toBe(true);
    const gravado = (await bancos[ids.adm].query(`SELECT client_secret FROM zoom_config`)).rows[0].client_secret as string;
    expect(gravado).not.toContain('segredo');
    // Mandar de volta o valor mascarado mantém o segredo.
    await api()
      .put('/api/v1/administrativo/zoom/config')
      .set(como('ana'))
      .send({ accountId: 'conta', clientId: 'cliente', clientSecret: cfg.clientSecret, ativo: true })
      .expect(200);
    const depois = corpo<{ clientSecret: string; ativo: boolean }>(
      await api().get('/api/v1/administrativo/zoom/config').set(como('ana')).expect(200),
    );
    expect(depois).toMatchObject({ clientSecret: cfg.clientSecret, ativo: true });
  });
});
