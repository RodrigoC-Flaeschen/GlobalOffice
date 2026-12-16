/*
 * Permissões do perfil de acesso no Financeiro, no Administrativo e em Tabelas: o operador com um
 * perfil que só visualiza não inclui, não altera e não exclui; depois de liberada cada
 * ação na matriz de Perfis, consegue. O gerente sem perfil continua com acesso total.
 * Rodam contra um PostgreSQL real (ver docs/TESTES.md).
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

d(
  'Permissões do perfil no Financeiro, no Administrativo e em Tabelas (e2e)',
  () => {
    let app: INestApplication;
    let central: Client;
    const doc = randomDoc();
    let tenant: string;
    let perfil: number;
    let bancos: Record<string, Client> = {};
    const tokens: Record<string, string> = {};

    const api = () => request(app.getHttpServer());
    const como = (quem: string) => ({
      Authorization: `Bearer ${tokens[quem]}`,
    });
    const corpo = (r: request.Response) => r.body.data ?? r.body;
    const login = async (usuario: string) =>
      corpo(
        await api()
          .post('/api/v1/auth/login')
          .send({ cnpj: doc, login: usuario, password: SENHA })
          .expect(200),
      ).accessToken as string;
    /** Muda o que o perfil do operador pode fazer numa tela. */
    const liberar = (
      tela: string,
      acoes: Partial<Record<'create' | 'edit' | 'delete', boolean>>,
    ) =>
      bancos[tenant].query(
        `UPDATE permissions SET can_create = $3, can_edit = $4, can_delete = $5
        WHERE profile_id = $1 AND module_code = $2`,
        [perfil, tela, !!acoes.create, !!acoes.edit, !!acoes.delete],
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
      tenant = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ('E2E Perfis', $1, 'ativo') RETURNING id`,
          [doc],
        )
      ).rows[0].id;
      for (const modulo of ['financeiro', 'administrativo'])
        await central.query(
          `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
          [tenant, modulo],
        );
      bancos = await criarBancosDosClientes(DB!, [tenant]);

      perfil = (
        await bancos[tenant].query(
          `INSERT INTO profiles (nome) VALUES ('Só consulta') RETURNING id`,
        )
      ).rows[0].id;
      for (const tela of ['modelos-notas', 'registro-eventos', 'areas'])
        await bancos[tenant].query(
          `INSERT INTO permissions (profile_id, module_code, can_view) VALUES ($1, $2, true)`,
          [perfil, tela],
        );
      const hash = await bcrypt.hash(SENHA, 10);
      for (const [login, tipo, perfilId] of [
        ['admin', 'gerente', null],
        ['operador', 'operador', perfil],
      ] as const)
        await bancos[tenant].query(
          `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
         VALUES ($1, $1, $2, $3, $4, true, false)`,
          [login, hash, tipo, perfilId],
        );

      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = moduleRef.createNestApplication();
      configureApp(app);
      await app.init();
      tokens.admin = await login('admin');
      tokens.operador = await login('operador');
    }, 300_000);

    afterAll(async () => {
      if (app) await app.close();
      if (central) {
        await apagarBancosDosClientes(central, bancos, [tenant]);
        await central.end();
      }
    });

    /** Inclui, altera e exclui, primeiro sem e depois com cada ação liberada. */
    const cicloCompleto = async (
      tela: string,
      url: string,
      novo: object,
      mudanca: object,
    ) => {
      await api().get(url).set(como('operador')).expect(200);
      await api().post(url).set(como('operador')).send(novo).expect(403);

      await liberar(tela, { create: true });
      const id = (
        corpo(
          await api().post(url).set(como('operador')).send(novo).expect(201),
        ) as { id: number }
      ).id;
      await api()
        .put(`${url}/${id}`)
        .set(como('operador'))
        .send(mudanca)
        .expect(403);
      await api().delete(`${url}/${id}`).set(como('operador')).expect(403);

      await liberar(tela, { create: true, edit: true });
      await api()
        .put(`${url}/${id}`)
        .set(como('operador'))
        .send(mudanca)
        .expect(200);
      await api().delete(`${url}/${id}`).set(como('operador')).expect(403);

      await liberar(tela, { create: true, edit: true, delete: true });
      await api()
        .delete(`${url}/${id}`)
        .set(como('operador'))
        .expect((r) => expect([200, 204]).toContain(r.status));
    };

    it('Financeiro: modelos de notas seguem o perfil', async () => {
      await cicloCompleto(
        'modelos-notas',
        '/api/v1/financeiro/config/modelos-notas',
        { nome: 'Modelo E2E' },
        { nome: 'Modelo E2E alterado' },
      );
    });

    it('Administrativo: registro de eventos segue o perfil', async () => {
      await cicloCompleto(
        'registro-eventos',
        '/api/v1/administrativo/eventos',
        { dia: '15/11', evento: 'Evento E2E' },
        { evento: 'Evento E2E alterado' },
      );
    });

    it('Tabelas: a tela de cada tabela auxiliar segue o perfil', async () => {
      await cicloCompleto(
        'areas',
        '/api/v1/tabelas/areas',
        { descricao: 'Área E2E' },
        { descricao: 'Área E2E alterada' },
      );
      // Liberar Áreas não libera outra tabela.
      await api()
        .post('/api/v1/tabelas/class-tarefas')
        .set(como('operador'))
        .send({ descricao: 'Classificação E2E' })
        .expect(403);
    });

    it('o perfil de uma tela não libera outra', async () => {
      await api()
        .post('/api/v1/financeiro/config/comissoes')
        .set(como('operador'))
        .send({ nome: 'Comissão E2E' })
        .expect(403);
      await api()
        .post('/api/v1/administrativo/documentos/templates')
        .set(como('operador'))
        .send({ titulo: 'Modelo E2E', conteudo: '<p>x</p>' })
        .expect(403);
    });

    it('gerente sem perfil grava sem restrição', async () => {
      const r = corpo(
        await api()
          .post('/api/v1/administrativo/documentos/templates')
          .set(como('admin'))
          .send({ titulo: 'Modelo do gerente', conteudo: '<p>x</p>' })
          .expect(201),
      ) as { id: number };
      await api()
        .delete(`/api/v1/administrativo/documentos/templates/${r.id}`)
        .set(como('admin'))
        .expect((x) => expect([200, 204]).toContain(x.status));
    });
  },
);
