/*
 * Testes de integração do banco de dados por cliente.
 * Rodam contra um PostgreSQL real, com as migrations já aplicadas no banco central.
 *
 *   E2E_POSTGRES_DB=globaloffice \
 *   POSTGRES_HOST=... POSTGRES_USER=<dono, com CREATEDB> POSTGRES_PASSWORD=... JWT_SECRET=qualquer \
 *   npx jest --config ./test/jest-e2e.json --runInBand test/banco-por-cliente.e2e-spec.ts
 *
 * Sem E2E_POSTGRES_DB os testes são ignorados. Os bancos e dados criados são removidos no final.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { join } from 'path';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { TenantDatabaseProvisioner } from '../src/common/tenant/tenant-database.provisioner';
import { TenantDatabaseService } from '../src/common/tenant/tenant-database.service';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const randomDoc = () =>
  Array.from({ length: 14 }, () => randomInt(10)).join('');

const creds = () => ({
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  user: process.env.POSTGRES_USER!,
  password: process.env.POSTGRES_PASSWORD!,
});

d('Um banco de dados para cada cliente (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  const docA = randomDoc();
  const docB = randomDoc();
  const docNovo = randomDoc();
  let tenantA: string;
  let tenantB: string;
  let tenantNovo: string;
  let tokenA: string;
  let tokenB: string;
  let provisioner: TenantDatabaseProvisioner;

  const api = () => request(app.getHttpServer());
  /** Faz login e devolve o token de acesso e o de renovação (que vem só no cookie). */
  const login = async (cnpj: string, user = 'gerente', senha = SENHA) => {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ cnpj, login: user, password: senha })
      .expect(200);
    const body = (res.body.data ?? res.body) as Record<string, any>;
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    const cookie = cookies.find((c) => c.startsWith('go_sessao=')) ?? '';
    const refreshToken = decodeURIComponent(cookie.split(';')[0].slice('go_sessao='.length));
    return { ...body, accessToken: body.accessToken as string, refreshToken, cookie, body };
  };
  /** Banco do cliente gravado no cadastro central. */
  const nomeDoBanco = async (tenantId: string) => {
    const r = await central.query(`SELECT db_name FROM tenants WHERE id = $1`, [tenantId]);
    return r.rows[0].db_name as string;
  };
  const dbOf = async (tenantId: string) => {
    const c = new Client({ ...creds(), database: await nomeDoBanco(tenantId) });
    await c.connect();
    return c;
  };

  beforeAll(async () => {
    process.env.POSTGRES_DB = DB;
    central = new Client({ ...creds(), database: DB });
    await central.connect();

    const hash = await bcrypt.hash(SENHA, 10);
    const novoTenant = async (nome: string, doc: string, modulos: string[]) => {
      const [t] = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [nome, doc],
        )
      ).rows;
      await central.query(
        `INSERT INTO users (tenant_id, nome, login, senha_hash, tipo, is_active, is_controller) VALUES ($1, 'Gerente', 'gerente', $2, 'gerente', true, true)`,
        [t.id, hash],
      );
      for (const m of modulos) {
        await central.query(
          `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
          [t.id, m],
        );
      }
      await central.query(
        `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES ($1, '2026-01-01', 321)`,
        [t.id],
      );
      return t.id as string;
    };
    tenantA = await novoTenant('E2E Banco A', docA, ['financeiro']);
    // Usuário ainda com a senha inicial: precisa trocar no primeiro acesso.
    await central.query(
      `INSERT INTO users (tenant_id, nome, login, senha_hash, tipo, is_active, is_controller) VALUES ($1, 'Novato', 'novato', $2, 'gerente', true, true)`,
      [tenantA, await bcrypt.hash('123456', 10)],
    );
    tenantB = await novoTenant('E2E Banco B', docB, ['administrativo']);

    // Clientes antigos: mesmo caminho do comando dist/scripts/bancos-clientes.js
    provisioner = new TenantDatabaseProvisioner({
      admin: creds(),
      centralDb: DB!,
      appRole: null,
      migrations: [join(__dirname, '..', 'src', 'database', 'migrations', '*.ts')],
    });
    await provisioner.migrateExisting(tenantA);
    await provisioner.migrateExisting(tenantB);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    tokenA = (await login(docA)).accessToken;
    tokenB = (await login(docB)).accessToken;
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      const ids = [tenantA, tenantB, tenantNovo].filter(Boolean);
      for (const id of ids) {
        const db = await nomeDoBanco(id);
        if (db) await central.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`);
        await central.query(
          `DROP DATABASE IF EXISTS "go_${id.replace(/-/g, '')}" WITH (FORCE)`,
        );
      }
      for (const table of ['fin_receitas', 'tenant_modules', 'users']) {
        await central.query(
          `DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`,
          [ids],
        );
      }
      await central.query(`DELETE FROM tenants WHERE id = ANY($1::uuid[])`, [
        ids,
      ]);
      await central.end();
    }
  });

  it('os clientes antigos ganharam banco próprio com os dados copiados', async () => {
    const rows = (
      await central.query(
        `SELECT id, db_name FROM tenants WHERE id = ANY($1::uuid[])`,
        [[tenantA, tenantB]],
      )
    ).rows;
    for (const r of rows) expect(r.db_name).toMatch(/^GlobalOffice_[0-9]{3,}$/);
    // Numeração sequencial: o cliente seguinte ganha o número seguinte.
    const numero = (db: string) => Number(db.slice('GlobalOffice_'.length));
    const [dbA, dbB] = [tenantA, tenantB].map((id) => rows.find((r) => r.id === id)!.db_name);
    expect(numero(dbB)).toBe(numero(dbA) + 1);

    const a = await dbOf(tenantA);
    try {
      const receitas = await a.query(`SELECT tenant_id FROM fin_receitas`);
      expect(receitas.rows).toEqual([{ tenant_id: tenantA }]);
      const tenants = await a.query(`SELECT id FROM tenants`);
      expect(tenants.rows).toEqual([{ id: tenantA }]);
      const outros = await a.query(
        `SELECT count(*)::int AS n FROM users WHERE tenant_id <> $1`,
        [tenantA],
      );
      expect(outros.rows[0].n).toBe(0);
    } finally {
      await a.end();
    }

    // A cópia que ficou no banco central foi conferida e apagada; o cadastro do cliente
    // e os módulos contratados continuam no central.
    for (const tabela of ['fin_receitas', 'users']) {
      const r = await central.query(
        `SELECT count(*)::int AS n FROM ${tabela} WHERE tenant_id = ANY($1::uuid[])`,
        [[tenantA, tenantB]],
      );
      expect(r.rows[0].n).toBe(0);
    }
    const modulos = await central.query(
      `SELECT count(*)::int AS n FROM tenant_modules WHERE tenant_id = ANY($1::uuid[])`,
      [[tenantA, tenantB]],
    );
    expect(modulos.rows[0].n).toBe(2);
  });

  it('a limpeza do central só apaga a cópia do próprio cliente e pode rodar de novo', async () => {
    // Cópia que sobrou no central de uma receita que existe no banco de A...
    const a = await dbOf(tenantA);
    let idA: number;
    try {
      idA = (await a.query(`SELECT id FROM fin_receitas ORDER BY id LIMIT 1`)).rows[0].id as number;
    } finally {
      await a.end();
    }
    await central.query(
      `INSERT INTO fin_receitas (id, tenant_id, data, total_liquido) VALUES ($1, $2, '2026-01-01', 321)`,
      [idA, tenantA],
    );
    // ...e uma linha de B no central (que não existe no banco de B).
    const idB = (
      await central.query(
        `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES ($1, '2026-04-04', 4) RETURNING id`,
        [tenantB],
      )
    ).rows[0].id as number;
    try {
      const dbA = await nomeDoBanco(tenantA);
      expect(await provisioner.limparCopiaNoCentral(tenantA, dbA)).toBe(1);
      // A linha de B continua no central.
      const b = await central.query(`SELECT 1 FROM fin_receitas WHERE id = $1`, [idB]);
      expect(b.rowCount).toBe(1);
      // Rodar de novo não apaga nada nem dá erro.
      expect(await provisioner.limparCopiaNoCentral(tenantA, dbA)).toBe(0);
    } finally {
      await central.query(`DELETE FROM fin_receitas WHERE id = ANY($1::int[])`, [[idA, idB]]);
    }
  });

  it('a limpeza do central não apaga nada se faltar registro no banco do cliente', async () => {
    const receita = (
      await central.query(
        `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES ($1, '2026-03-03', 9) RETURNING id`,
        [tenantA],
      )
    ).rows[0].id as number;
    try {
      await expect(
        provisioner.limparCopiaNoCentral(tenantA, await nomeDoBanco(tenantA)),
      ).rejects.toThrow(/Limpeza cancelada: fin_receitas/);
      const r = await central.query(`SELECT 1 FROM fin_receitas WHERE id = $1`, [receita]);
      expect(r.rowCount).toBe(1);
    } finally {
      await central.query(`DELETE FROM fin_receitas WHERE id = $1`, [receita]);
    }
  });

  it('o que o cliente grava vai para o banco dele, não para o central', async () => {
    const nome = `Pessoa E2E ${randomDoc()}`;
    await api()
      .post('/api/v1/pessoas')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ tipo: 'pf', nome })
      .expect(201);

    const b = await dbOf(tenantB);
    try {
      const noCliente = await b.query(
        `SELECT count(*)::int AS n FROM pessoas WHERE nome = $1`,
        [nome],
      );
      expect(noCliente.rows[0].n).toBe(1);
    } finally {
      await b.end();
    }
    const noCentral = await central.query(
      `SELECT count(*)::int AS n FROM pessoas WHERE nome = $1`,
      [nome],
    );
    expect(noCentral.rows[0].n).toBe(0);
  });

  it('não deixa repetir CPF/CNPJ no mesmo cliente, mas outro cliente pode usar o mesmo', async () => {
    const cpf = randomDoc().slice(0, 11);
    const comMascara = cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    await api()
      .post('/api/v1/pessoas')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ tipo: 'pf', nome: 'Primeira E2E', cpf })
      .expect(201);
    const repetido = await api()
      .post('/api/v1/pessoas')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ tipo: 'pf', nome: 'Segunda E2E', cpf: comMascara })
      .expect(409);
    expect(JSON.stringify(repetido.body)).toContain('Primeira E2E');

    // Duas gravações ao mesmo tempo (clique duplo): só uma passa.
    const outro = randomDoc().slice(0, 11);
    const juntas = await Promise.all(
      [1, 2].map((i) =>
        api()
          .post('/api/v1/pessoas')
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ tipo: 'pf', nome: `Clique ${i}`, cpf: outro }),
      ),
    );
    expect(juntas.map((r) => r.status).sort()).toEqual([201, 409]);

    // A tela consegue perguntar antes de salvar.
    const verif = await api()
      .get('/api/v1/pessoas/verificar-documento')
      .query({ cpfCnpj: comMascara })
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(JSON.stringify(verif.body)).toContain('"existe":true');

    // Outro cliente não enxerga nem é bloqueado pelo cadastro do cliente B.
    const verifA = await api()
      .get('/api/v1/pessoas/verificar-documento')
      .query({ cpfCnpj: cpf })
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(JSON.stringify(verifA.body)).toContain('"existe":false');
    await api()
      .post('/api/v1/pessoas')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ tipo: 'pf', nome: 'Mesmo CPF em outro cliente', cpf })
      .expect(201);
  });

  it('a checagem de módulos continua valendo (lida no banco central)', async () => {
    await api()
      .get('/api/v1/financeiro/receitas')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    await api()
      .get('/api/v1/financeiro/receitas')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(403);
    await api()
      .get('/api/v1/administrativo/tarefas')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);
  });

  it('a renovação de sessão encontra o token no banco do cliente', async () => {
    const { refreshToken, cookie, body } = await login(docA);
    expect(refreshToken.startsWith(`${tenantA}.`)).toBe(true);
    // Sessão em cookie protegido: o token de renovação não vem no corpo.
    expect(body).not.toHaveProperty('refreshToken');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    await api()
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie.split(';')[0])
      .send({})
      .expect((res) => expect([200, 201]).toContain(res.status));
    await api()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect((res) => expect([200, 201]).toContain(res.status));

    // No banco fica só a impressão digital do token, nunca o token.
    const a = await dbOf(tenantA);
    try {
      const rows = (await a.query(`SELECT token FROM refresh_tokens`)).rows as { token: string }[];
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.some((r) => r.token === refreshToken)).toBe(false);
      expect(rows.every((r) => /^[0-9a-f]{64}$/.test(r.token))).toBe(true);
    } finally {
      await a.end();
    }
    // O mesmo segredo com o prefixo de outro cliente não vale.
    const trocado = refreshToken.replace(tenantA, tenantB);
    await api()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: trocado })
      .expect(401);
  });

  it('cliente sem banco próprio é recusado no login (nunca usa o banco central)', async () => {
    const doc = randomDoc();
    const semBanco = (
      await central.query(
        `INSERT INTO tenants (nome, cnpj, status) VALUES ('E2E Sem Banco', $1, 'ativo') RETURNING id`,
        [doc],
      )
    ).rows[0].id as string;
    try {
      const res = await api()
        .post('/api/v1/auth/login')
        .send({ cnpj: doc, login: 'gerente', password: SENHA })
        .expect(503);
      expect(JSON.stringify(res.body)).toContain(
        'O banco de dados deste cliente ainda não foi criado',
      );
    } finally {
      await central.query(`DELETE FROM tenants WHERE id = $1`, [semBanco]);
    }
  });

  it('a Qualidata entra e renova a sessão usando o banco central', async () => {
    const master = (
      await central.query(
        `SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = '26481887000170'`,
      )
    ).rows[0].id as string;
    const userId = (
      await central.query(
        `INSERT INTO users (tenant_id, nome, login, senha_hash, tipo, is_active, is_controller)
         VALUES ($1, 'E2E Master', 'e2e-master', $2, 'gerente', true, true) RETURNING id`,
        [master, await bcrypt.hash(SENHA, 10)],
      )
    ).rows[0].id as string;
    try {
      const { cookie } = await login('26481887000170', 'e2e-master');
      await api()
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie.split(';')[0])
        .send({})
        .expect((res) => expect([200, 201]).toContain(res.status));
      // A sessão da Qualidata fica no banco central.
      const r = await central.query(
        `SELECT count(*)::int AS n FROM refresh_tokens WHERE user_id = $1`,
        [userId],
      );
      expect(r.rows[0].n).toBeGreaterThan(0);
    } finally {
      await central.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [userId]);
      await central.query(`DELETE FROM users WHERE id = $1`, [userId]);
    }
  });

  it('senha inicial: obriga a troca antes de usar o sistema', async () => {
    const primeiro = await login(docA, 'novato', '123456');
    expect(primeiro.body.user.trocarSenha).toBe(true);
    const auth = { Authorization: `Bearer ${primeiro.accessToken}` };

    // Até trocar, o sistema fica bloqueado; "me" continua liberado.
    await api().get('/api/v1/financeiro/receitas').set(auth).expect(403);
    await api().get('/api/v1/auth/me').set(auth).expect(200);

    // Repetir a senha inicial, deixar em branco ou errar a senha atual: recusa.
    // (Não há exigência de tamanho nem de letras/números: senha livre.)
    await api().post('/api/v1/auth/trocar-senha').set(auth)
      .send({ senhaAtual: '123456', novaSenha: '123456' }).expect(400);
    await api().post('/api/v1/auth/trocar-senha').set(auth)
      .send({ senhaAtual: '123456', novaSenha: '' }).expect(400);
    await api().post('/api/v1/auth/trocar-senha').set(auth)
      .send({ senhaAtual: 'errada', novaSenha: 'NovaSenha2026' }).expect(400);

    const troca = await api().post('/api/v1/auth/trocar-senha').set(auth)
      .send({ senhaAtual: '123456', novaSenha: 'abc' }).expect(200);
    const nova = troca.body.data ?? troca.body;
    expect(nova.user.trocarSenha).toBe(false);
    expect(nova).not.toHaveProperty('refreshToken');
    await api().get('/api/v1/financeiro/receitas')
      .set('Authorization', `Bearer ${nova.accessToken}`)
      .expect((res) => expect(res.status).not.toBe(403));

    // Entrar de novo com a senha nova não pede troca.
    const depois = await login(docA, 'novato', 'abc');
    expect(depois.body.user.trocarSenha).toBe(false);
  });

  it('cadastro de cliente novo cria o banco dele, vazio e só com o próprio cadastro', async () => {
    tenantNovo = (
      await central.query(
        `INSERT INTO tenants (nome, cnpj, status) VALUES ('E2E Banco Novo', $1, 'ativo') RETURNING id`,
        [docNovo],
      )
    ).rows[0].id;
    await central.query(
      `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, 'juridico', true)`,
      [tenantNovo],
    );
    await app.get(TenantDatabaseService).ensureDatabase(tenantNovo);

    const n = await dbOf(tenantNovo);
    try {
      expect((await n.query(`SELECT id FROM tenants`)).rows).toEqual([
        { id: tenantNovo },
      ]);
      expect(
        (await n.query(`SELECT module_code FROM tenant_modules`)).rows,
      ).toEqual([{ module_code: 'juridico' }]);
      expect(
        (await n.query(`SELECT count(*)::int AS n FROM users`)).rows[0].n,
      ).toBe(0);
      expect(
        (await n.query(`SELECT count(*)::int AS n FROM pessoas`)).rows[0].n,
      ).toBe(0);
    } finally {
      await n.end();
    }
  }, 300_000);

  it('banco com o nome antigo (go_<id>) é renomeado para GlobalOffice_<número>', async () => {
    const atual = await nomeDoBanco(tenantB);
    const antigo = `go_${tenantB.replace(/-/g, '')}`;
    // Simula um cliente criado antes do padrão novo.
    await central.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [atual],
    );
    await central.query(`ALTER DATABASE "${atual}" RENAME TO "${antigo}"`);
    await central.query(`UPDATE tenants SET db_name = $2 WHERE id = $1`, [tenantB, antigo]);

    const novo = await provisioner.renameLegacy(tenantB, antigo);
    expect(novo).toMatch(/^GlobalOffice_[0-9]{3,}$/);
    const r = await central.query(`SELECT db_name FROM tenants WHERE id = $1`, [tenantB]);
    expect(r.rows[0].db_name).toBe(novo);
    const existe = await central.query(
      `SELECT datname FROM pg_database WHERE datname = ANY($1::text[])`,
      [[novo, antigo]],
    );
    expect(existe.rows).toEqual([{ datname: novo }]);

    // Os dados continuam lá e a API volta a usar o banco (nome novo, depois do cache).
    const b = await dbOf(tenantB);
    try {
      const receitas = await b.query(`SELECT tenant_id FROM fin_receitas`);
      expect(receitas.rows).toEqual([{ tenant_id: tenantB }]);
    } finally {
      await b.end();
    }
    app.get(TenantDatabaseService).registry.invalidate(tenantB);
    const novoLogin = await login(docB);
    expect(novoLogin.accessToken).toBeTruthy();
  }, 120_000);
});
