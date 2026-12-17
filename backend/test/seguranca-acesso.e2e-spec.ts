/*
 * Testes de integração das correções da varredura de segurança (PR 20):
 * quem pode mexer em usuários e perfis, configurações sensíveis (SMTP e 2FA),
 * uploads e mensagens de login. Rodam contra um PostgreSQL real (ver docs/TESTES.md).
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const randomDoc = () => Array.from({ length: 14 }, () => randomInt(10)).join('');
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

d('Segurança: permissões, configurações e uploads (e2e)', () => {
  let app: INestApplication;
  let owner: Client;
  const doc = randomDoc();
  let tenant: string;
  let perfilRestrito: number;
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  /** Conexão com o banco próprio do cliente (onde ficam os dados dele). */
  let bancos: Record<string, Client> = {};
  const banco = () => bancos[tenant];

  const api = () => request(app.getHttpServer());
  const auth = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const login = async (usuario: string) => {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ cnpj: doc, login: usuario, password: SENHA })
      .expect(200);
    return (res.body.data ?? res.body).accessToken as string;
  };

  beforeAll(async () => {
    process.env.POSTGRES_DB = DB;
    owner = new Client({
      host: process.env.POSTGRES_HOST ?? 'localhost',
      port: Number(process.env.POSTGRES_PORT ?? 5432),
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: DB,
    });
    await owner.connect();

    const hash = await bcrypt.hash(SENHA, 10);
    tenant = (
      await owner.query(
        `INSERT INTO tenants (nome, cnpj, status) VALUES ('E2E Segurança', $1, 'ativo') RETURNING id`,
        [doc],
      )
    ).rows[0].id;
    bancos = await criarBancosDosClientes(DB!, [tenant]);
    perfilRestrito = (
      await banco().query(
        `INSERT INTO profiles (nome) VALUES ('Restrito') RETURNING id`,
      )
    ).rows[0].id;
    const novoUsuario = async (login: string, tipo: string, perfilId: number | null) =>
      (
        await banco().query(
          `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
           VALUES ($1, $1, $2, $3, $4, true, false) RETURNING id`,
          [login, hash, tipo, perfilId],
        )
      ).rows[0].id as string;
    ids.admin = await novoUsuario('admin', 'gerente', null); // gerente sem perfil = acesso total
    ids.gerenteRestrito = await novoUsuario('gerente2', 'gerente', perfilRestrito);
    ids.operador = await novoUsuario('operador', 'operador', perfilRestrito);
    ids.operador2 = await novoUsuario('operador2', 'operador', perfilRestrito);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    tokens.admin = await login('admin');
    tokens.gerenteRestrito = await login('gerente2');
    tokens.operador = await login('operador');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (owner) {
      await apagarBancosDosClientes(owner, bancos, [tenant]);
      await owner.end();
    }
  });

  describe('usuários', () => {
    it('operador NÃO troca a senha do administrador', async () => {
      await api()
        .post(`/api/v1/users/${ids.admin}/reset-password`)
        .set(auth('operador'))
        .send({ password: 'Invasao123' })
        .expect(403);
      await api()
        .patch(`/api/v1/users/${ids.admin}`)
        .set(auth('operador'))
        .send({ senha: 'Invasao123' })
        .expect(403);
    });

    it('operador NÃO exclui nem desativa outro usuário', async () => {
      await api().delete(`/api/v1/users/${ids.operador2}`).set(auth('operador')).expect(403);
      await api()
        .patch(`/api/v1/users/${ids.operador2}`)
        .set(auth('operador'))
        .send({ isActive: false })
        .expect(403);
    });

    it('ninguém aumenta o próprio acesso (perfil nulo = acesso total)', async () => {
      await api()
        .patch(`/api/v1/users/${ids.gerenteRestrito}`)
        .set(auth('gerenteRestrito'))
        .send({ perfilId: null })
        .expect(403);
      await api()
        .patch(`/api/v1/users/${ids.operador}`)
        .set(auth('operador'))
        .send({ modulosAcesso: ['financeiro'] })
        .expect(403);
    });

    it('cada um ainda altera os próprios dados pessoais', async () => {
      await api()
        .patch(`/api/v1/users/${ids.operador}`)
        .set(auth('operador'))
        .send({ celular: '11999990000' })
        .expect(200);
    });

    it('gerente com perfil restrito NÃO mexe no administrador nem concede acesso total', async () => {
      await api()
        .post(`/api/v1/users/${ids.admin}/reset-password`)
        .set(auth('gerenteRestrito'))
        .send({ password: 'Invasao123' })
        .expect(403);
      await api()
        .patch(`/api/v1/users/${ids.operador2}`)
        .set(auth('gerenteRestrito'))
        .send({ perfilId: null })
        .expect(200); // operador sem perfil não tem acesso total
      await api()
        .post('/api/v1/users')
        .set(auth('gerenteRestrito'))
        .send({ nome: 'Novo Admin', login: 'novoadmin', senha: 'Senha1234', tipo: 'gerente' })
        .expect(403);
    });

    it('reset feito pela gerência obriga a trocar a senha e derruba as sessões', async () => {
      await login('operador2');
      await api()
        .post(`/api/v1/users/${ids.operador2}/reset-password`)
        .set(auth('admin'))
        .send({ password: 'Provisoria123' })
        .expect(204);
      const u = await banco().query(`SELECT trocar_senha FROM users WHERE id = $1`, [ids.operador2]);
      expect(u.rows[0].trocar_senha).toBe(true);
      const t = await banco().query(`SELECT count(*)::int AS n FROM refresh_tokens WHERE user_id = $1`, [ids.operador2]);
      expect(t.rows[0].n).toBe(0);
    });
  });

  describe('perfis de acesso', () => {
    it('operador e gerente restrito NÃO alteram permissões de perfil', async () => {
      const body = { permissions: [{ moduleCode: 'financeiro', canView: true, canCreate: true, canEdit: true, canDelete: true }] };
      await api().put(`/api/v1/profiles/${perfilRestrito}/permissions`).set(auth('operador')).send(body).expect(403);
      await api().put(`/api/v1/profiles/${perfilRestrito}/permissions`).set(auth('gerenteRestrito')).send(body).expect(403);
      await api().put(`/api/v1/profiles/${perfilRestrito}/permissions`).set(auth('admin')).send(body).expect(200);
    });
  });

  describe('configurações sensíveis', () => {
    it('só o administrador altera o SMTP, e a senha nunca volta para a tela', async () => {
      const cfg = { host: 'smtp.exemplo.com.br', porta: 587, usuario: 'u', senha: 'senha-smtp-secreta', remetente: 'a@exemplo.com.br' };
      await api().put('/api/v1/smtp').set(auth('operador')).send(cfg).expect(403);
      await api().put('/api/v1/smtp').set(auth('admin')).send(cfg).expect(200);
      const res = await api().get('/api/v1/smtp').set(auth('operador')).expect(200);
      const senha = (res.body.data ?? res.body).senha as string;
      expect(senha).not.toContain('senha-smtp-secreta');
      // guardada criptografada no banco
      const row = await banco().query(`SELECT senha FROM smtp_configs`);
      expect(row.rows[0].senha.startsWith('enc:v1:')).toBe(true);
      // salvar de novo com a máscara mantém a senha
      await api().put('/api/v1/smtp').set(auth('admin')).send({ ...cfg, senha }).expect(200);
      const row2 = await banco().query(`SELECT senha FROM smtp_configs`);
      expect(row2.rows[0].senha.startsWith('enc:v1:')).toBe(true);
    });

    it('teste de SMTP não sonda a rede interna', async () => {
      await api()
        .post('/api/v1/smtp/test')
        .set(auth('admin'))
        .send({ host: '127.0.0.1', porta: 5432, destinatario: 'x@exemplo.com.br' })
        .expect(400);
      await api()
        .post('/api/v1/smtp/test')
        .set(auth('operador'))
        .send({ host: 'smtp.exemplo.com.br', porta: 587, destinatario: 'x@exemplo.com.br' })
        .expect(403);
    });

    it('só o administrador liga/desliga o 2FA', async () => {
      await api().post('/api/v1/tabelas/autenticacao-2fa').set(auth('operador')).send({ habilitado: false }).expect(403);
    });
  });

  describe('uploads', () => {
    it('foto falsa (HTML com nome .png) é recusada', async () => {
      await api()
        .patch(`/api/v1/users/${ids.operador}/photo`)
        .set(auth('operador'))
        .attach('photo', Buffer.from('<script>alert(1)</script>'), { filename: 'x.png', contentType: 'image/png' })
        .expect(400);
    });

    it('extensão perigosa é recusada mesmo dizendo ser imagem', async () => {
      await api()
        .patch(`/api/v1/users/${ids.operador}/photo`)
        .set(auth('operador'))
        .attach('photo', PNG_1PX, { filename: 'x.html', contentType: 'image/png' })
        .expect(400);
    });

    it('id com "../" na URL não grava arquivo fora da pasta', async () => {
      const antes = existsSync(join(process.cwd(), 'x-traversal')) ;
      await api()
        .patch(`/api/v1/users/..%2F..%2Fx-traversal/photo`)
        .set(auth('operador'))
        .attach('photo', PNG_1PX, { filename: 'a.png', contentType: 'image/png' })
        .expect((r) => expect([400, 404]).toContain(r.status));
      expect(antes).toBe(false);
      const soltos = readdirSync(process.cwd()).filter((f) => f.startsWith('x-traversal'));
      expect(soltos).toEqual([]);
    });

    it('foto verdadeira é aceita, com nome gerado pelo servidor', async () => {
      const res = await api()
        .patch(`/api/v1/users/${ids.operador}/photo`)
        .set(auth('operador'))
        .attach('photo', PNG_1PX, { filename: 'minha foto.png', contentType: 'image/png' })
        .expect(200);
      const url = (res.body.data ?? res.body).photoUrl as string;
      expect(url).toMatch(/^\/uploads\/fotos\/usuario-[0-9a-f-]{36}\.png$/);
    });
  });

  describe('controle de acesso e troca de executor', () => {
    it('cada login fica registrado e só a gerência consulta', async () => {
      const r = await banco().query(`SELECT count(*)::int AS n FROM acessos_usuarios WHERE user_id = $1`, [ids.operador]);
      expect(r.rows[0].n).toBeGreaterThan(0);
      await api().get('/api/v1/users/acessos').set(auth('operador')).expect(403);
      const res = await api()
        .get(`/api/v1/users/acessos?userId=${ids.operador}`)
        .set(auth('admin'))
        .expect(200);
      const body = res.body.resumo ? res.body : res.body.data;
      expect(body.pagination.total).toBeGreaterThan(0);
      expect(body.resumo).toHaveLength(1);
      expect(body.resumo[0].userId).toBe(ids.operador);
    });

    it('troca só o trabalho em aberto, e só pela gerência', async () => {
      const aberta = (await banco().query(
        `INSERT INTO tarefas (executor) VALUES ('operador2') RETURNING id`,
      )).rows[0].id;
      const concluida = (await banco().query(
        `INSERT INTO tarefas (executor, situacao) VALUES ('operador2', 'concluida') RETURNING id`,
      )).rows[0].id;
      const corpo = { deUserId: ids.operador2, paraUserId: ids.operador };
      await api().post('/api/v1/users/trocar-executor').set(auth('operador')).send(corpo).expect(403);
      await api()
        .post('/api/v1/users/trocar-executor')
        .set(auth('admin'))
        .send({ deUserId: ids.operador, paraUserId: ids.operador })
        .expect(400);
      await api().post('/api/v1/users/trocar-executor').set(auth('admin')).send(corpo).expect(201);
      const t = await banco().query(`SELECT id, executor FROM tarefas WHERE id IN ($1, $2)`, [aberta, concluida]);
      const executor = (id: number) => t.rows.find((x) => x.id === id).executor;
      expect(executor(aberta)).toBe('operador');
      expect(executor(concluida)).toBe('operador2');
    });

    it('recusa usuário que não existe neste cliente, destino inativo e data inválida', async () => {
      // Cada cliente tem o próprio banco: o id de um usuário de outro cliente não existe aqui.
      await api()
        .post('/api/v1/users/trocar-executor')
        .set(auth('admin'))
        .send({ deUserId: '00000000-0000-4000-8000-000000000000', paraUserId: ids.operador })
        .expect(404);
      await banco().query(`UPDATE users SET is_active = false WHERE id = $1`, [ids.operador2]);
      await api()
        .post('/api/v1/users/trocar-executor')
        .set(auth('admin'))
        .send({ deUserId: ids.operador, paraUserId: ids.operador2 })
        .expect(400);
      await banco().query(`UPDATE users SET is_active = true WHERE id = $1`, [ids.operador2]);
      await api().get('/api/v1/users/acessos?de=ontem').set(auth('admin')).expect(400);
    });
  });

  describe('login', () => {
    it('não revela se o usuário existe', async () => {
      const semUsuario = await api()
        .post('/api/v1/auth/login')
        .send({ cnpj: doc, login: 'naoexiste', password: 'x' })
        .expect(401);
      const senhaErrada = await api()
        .post('/api/v1/auth/login')
        .send({ cnpj: doc, login: 'admin', password: 'errada' })
        .expect(401);
      expect(semUsuario.body.message).toBe(senhaErrada.body.message);
    });
  });
});
