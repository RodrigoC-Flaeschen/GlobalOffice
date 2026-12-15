/*
 * Testes de integração do isolamento por cliente e dos módulos contratados.
 * Rodam contra um PostgreSQL real, com as migrations já aplicadas.
 *
 *   E2E_POSTGRES_DB=globaloffice_teste \
 *   POSTGRES_HOST=... POSTGRES_USER=<dono> POSTGRES_PASSWORD=... JWT_SECRET=qualquer \
 *   [E2E_APP_DB_USER=globaloffice_app E2E_APP_DB_PASSWORD=...]   # opcional: testa o RLS
 *   npm run test:e2e:tenancy
 *
 * Sem E2E_POSTGRES_DB os testes são ignorados. Os dados criados são removidos no final.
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

function pgClient(user?: string, password?: string) {
  return new Client({
    host: process.env.POSTGRES_HOST ?? 'localhost',
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    user: user ?? process.env.POSTGRES_USER,
    password: password ?? process.env.POSTGRES_PASSWORD,
    database: DB,
  });
}

d('Isolamento multi-tenant e módulos contratados (e2e)', () => {
  let app: INestApplication;
  let owner: Client;
  const docA = randomDoc();
  const docB = randomDoc();
  let tenantA: string;
  let tenantB: string;
  let receitaA: number;
  let tokenA: string;
  let tokenB: string;
  /** Conexão com o banco próprio de cada cliente. */
  let bancos: Record<string, Client> = {};

  const api = () => request(app.getHttpServer());
  const login = async (cnpj: string) => {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ cnpj, login: 'gerente', password: SENHA })
      .expect(200);
    return (res.body.data ?? res.body).accessToken as string;
  };

  beforeAll(async () => {
    process.env.POSTGRES_DB = DB;
    owner = pgClient();
    await owner.connect();

    const hash = await bcrypt.hash(SENHA, 10);
    const novoTenant = async (nome: string, doc: string, modulos: string[]) => {
      const [t] = (
        await owner.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [nome, doc],
        )
      ).rows;
      await owner.query(
        `INSERT INTO users (tenant_id, nome, login, senha_hash, tipo, is_active, is_controller) VALUES ($1, 'Gerente', 'gerente', $2, 'gerente', true, true)`,
        [t.id, hash],
      );
      for (const m of modulos) {
        await owner.query(
          `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
          [t.id, m],
        );
      }
      return t.id as string;
    };
    tenantA = await novoTenant('E2E Cliente A', docA, ['financeiro']);
    tenantB = await novoTenant('E2E Cliente B', docB, ['administrativo']);
    receitaA = (
      await owner.query(
        `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES ($1, '2026-01-01', 123) RETURNING id`,
        [tenantA],
      )
    ).rows[0].id;

    bancos = await criarBancosDosClientes(DB!, [tenantA, tenantB]);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    tokenA = await login(docA);
    tokenB = await login(docB);
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (owner) {
      await apagarBancosDosClientes(owner, bancos);
      const ids = [tenantA, tenantB].filter(Boolean);
      await owner.query(
        `DELETE FROM fin_receitas_parcelas WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM fin_despesas_parcelas WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM fin_despesas WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM escritorios WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM fin_receitas WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM advogados WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM pessoas WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM empresas WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM tenant_modules WHERE tenant_id = ANY($1::uuid[])`,
        [ids],
      );
      await owner.query(
        `DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE tenant_id = ANY($1::uuid[]))`,
        [ids],
      );
      await owner.query(`DELETE FROM users WHERE tenant_id = ANY($1::uuid[])`, [
        ids,
      ]);
      await owner.query(`DELETE FROM tenants WHERE id = ANY($1::uuid[])`, [
        ids,
      ]);
      await owner.end();
    }
  });

  describe('módulos contratados', () => {
    it('cliente com Financeiro acessa o Financeiro', async () => {
      await api()
        .get('/api/v1/financeiro/receitas')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);
    });

    it('cliente sem Financeiro recebe 403 no Financeiro', async () => {
      const res = await api()
        .get('/api/v1/financeiro/receitas')
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(403);
      expect(res.body.message).toContain('financeiro');
    });

    it('cliente sem Financeiro recebe 403 na Gestão de Cobrança e no Estoque', async () => {
      for (const rota of [
        '/api/v1/gestao-cobranca/unidades',
        '/api/v1/gestao-cobranca/cobrancas',
        '/api/v1/gestao-cobranca/registros',
        '/api/v1/estoque/movimentacoes',
      ]) {
        await api()
          .get(rota)
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(403);
      }
    });

    it('cliente sem Administrativo recebe 403 no Administrativo', async () => {
      await api()
        .get('/api/v1/administrativo/tarefas')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(403);
    });

    it('cliente sem Jurídico recebe 403 no cadastro de advogados', async () => {
      await api()
        .get('/api/v1/cadastros/advogados')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(403);
    });

    it('marcação J/F/A do Menu do Sistema libera a tela para os módulos marcados', async () => {
      const original = (
        await owner.query(
          `SELECT valor FROM sistema_configs WHERE chave = 'menu-sistema'`,
        )
      ).rows[0]?.valor as unknown;
      const salvar = (valor: unknown) =>
        owner.query(
          `INSERT INTO sistema_configs (chave, valor) VALUES ('menu-sistema', $1)
           ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`,
          [JSON.stringify(valor)],
        );
      try {
        // Advogados marcado com J e F: cliente A (só Financeiro) passa a acessar
        await salvar({
          cadastros: [
            {
              key: 'advogados',
              label: 'Advogados',
              sistemas: ['juridico', 'financeiro'],
            },
          ],
        });
        await api()
          .get('/api/v1/cadastros/advogados')
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(200);
        // Cliente B (só Administrativo) não tem nenhum módulo marcado: continua 403
        await api()
          .get('/api/v1/cadastros/advogados')
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(403);
        // A marcação não abre outras rotas
        await api()
          .get('/api/v1/administrativo/tarefas')
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(403);

        // Escrita liberada pela marcação continua isolada por cliente
        await salvar({
          cadastros: [
            {
              key: 'advogados',
              label: 'Advogados',
              sistemas: ['financeiro', 'administrativo'],
            },
          ],
        });
        const criado = await api()
          .post('/api/v1/cadastros/advogados')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({ nome: 'Advogado do cliente A' })
          .expect(201);
        const idAdvogado = (criado.body.data ?? criado.body).id as number;
        const listaB = await api()
          .get('/api/v1/cadastros/advogados')
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(200);
        expect(JSON.stringify(listaB.body)).not.toContain(
          'Advogado do cliente A',
        );
        await api()
          .delete(`/api/v1/cadastros/advogados/${idAdvogado}`)
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(404);
        await api()
          .delete(`/api/v1/cadastros/advogados/${idAdvogado}`)
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(204);
      } finally {
        if (original === undefined) {
          await owner.query(
            `DELETE FROM sistema_configs WHERE chave = 'menu-sistema'`,
          );
        } else {
          await salvar(original);
        }
      }
    });

    it('suspender o módulo bloqueia na hora, sem esperar o token expirar', async () => {
      await owner.query(
        `UPDATE tenant_modules SET is_active = false WHERE tenant_id = $1 AND module_code = 'financeiro'`,
        [tenantA],
      );
      await api()
        .get('/api/v1/financeiro/receitas')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(403);
      await owner.query(
        `UPDATE tenant_modules SET is_active = true WHERE tenant_id = $1 AND module_code = 'financeiro'`,
        [tenantA],
      );
    });

    it('rotas da Qualidata são negadas a clientes', async () => {
      await api()
        .get('/api/v1/sistema-config/menu-sistema')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(403);
      await api()
        .get('/api/v1/pessoas/modulos-stats')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(403);
      await api()
        .get('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(403);
    });
  });

  describe('isolamento de dados', () => {
    beforeAll(async () => {
      // B passa a ter Financeiro para que o teste chegue até a camada de dados.
      await owner.query(
        `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, 'financeiro', true)`,
        [tenantB],
      );
    });

    it('o topo recebe o nome do próprio cliente (login e /auth/me), nunca o de outro', async () => {
      const res = await api()
        .post('/api/v1/auth/login')
        .send({ cnpj: docA, login: 'gerente', password: SENHA })
        .expect(200);
      expect((res.body.data ?? res.body).user.clienteNome).toBe(
        'E2E Cliente A',
      );

      const me = await api()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);
      expect((me.body.data ?? me.body).clienteNome).toBe('E2E Cliente B');
    });

    it('busca rápida de pessoas: o limit corta a lista e não mostra pessoas de outro cliente', async () => {
      for (const [tenant, nome] of [
        [tenantA, 'E2EBusca Ana'],
        [tenantA, 'E2EBusca Bruno'],
        [tenantA, 'E2EBusca Carla'],
        [tenantB, 'E2EBusca Daniel'],
      ]) {
        await bancos[tenant].query(
          `INSERT INTO pessoas (tenant_id, nome) VALUES ($1, $2)`,
          [tenant, nome],
        );
      }
      const nomes = async (token: string, limit: string) => {
        const res = await api()
          .get('/api/v1/pessoas')
          .query({ nome: 'E2EBusca', limit })
          .set('Authorization', `Bearer ${token}`)
          .expect(200);
        return (res.body.data ?? res.body).map((p: { nome: string }) => p.nome);
      };

      expect(await nomes(tokenA, '2')).toEqual([
        'E2EBusca Ana',
        'E2EBusca Bruno',
      ]);
      // Um limit alto não abre a lista de outro cliente.
      expect(await nomes(tokenB, '500')).toEqual(['E2EBusca Daniel']);
    });

    it('CNPJ de empresa: repetido no mesmo cliente é recusado, em outro cliente é livre', async () => {
      const cnpj = '45.723.174/0001-10';
      const criar = (token: string, razaoSocial: string) =>
        api()
          .post('/api/v1/empresas')
          .set('Authorization', `Bearer ${token}`)
          .send({ razaoSocial, cnpj });
      await criar(tokenA, 'E2E Empresa Alfa').expect(201);
      // Outro cliente pode ter uma empresa com o mesmo CNPJ.
      await criar(tokenB, 'E2E Empresa Beta').expect(201);
      // No mesmo cliente, o aviso diz quem já usa o CNPJ (mesmo digitado sem pontos).
      const res = await api()
        .post('/api/v1/empresas')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ razaoSocial: 'E2E Empresa Gama', cnpj: '45723174000110' })
        .expect(409);
      expect(res.body.message).toBe(
        'Este CNPJ já está cadastrado para a empresa E2E Empresa Alfa.',
      );
    });

    it('CNPJ de empresa: alterar para um CNPJ de outra empresa é recusado; alterar outro campo, não', async () => {
      const auth = { Authorization: `Bearer ${tokenA}` };
      const outra = await api()
        .post('/api/v1/empresas')
        .set(auth)
        .send({ razaoSocial: 'E2E Empresa Delta', cnpj: '11.444.777/0001-61' })
        .expect(201);
      const id = (outra.body.data ?? outra.body).id as number;
      const res = await api()
        .put(`/api/v1/empresas/${id}`)
        .set(auth)
        .send({ razaoSocial: 'E2E Empresa Delta', cnpj: '45.723.174/0001-10' })
        .expect(409);
      expect(res.body.message).toBe(
        'Este CNPJ já está cadastrado para a empresa E2E Empresa Alfa.',
      );
      // Mudar só o nome, mantendo o próprio CNPJ, continua livre.
      await api()
        .put(`/api/v1/empresas/${id}`)
        .set(auth)
        .send({ razaoSocial: 'E2E Empresa Delta Nova', cnpj: '11444777000161' })
        .expect(200);
    });

    it('CNPJ de escritório: repetido no mesmo cliente é recusado, em outro cliente é livre', async () => {
      const cnpj = '06.990.590/0001-23';
      const criar = (token: string, escritorio: string) =>
        api()
          .post('/api/v1/escritorios')
          .set('Authorization', `Bearer ${token}`)
          .send({ escritorio, cnpj });
      await criar(tokenA, 'E2E Matriz').expect(201);
      await criar(tokenB, 'E2E Matriz B').expect(201);
      const res = await criar(tokenA, 'E2E Filial').expect(409);
      expect(res.body.message).toBe(
        'Este CNPJ já está cadastrado para o escritório E2E Matriz.',
      );
    });

    it('Consulta de Despesas: cada título traz o pago, o em aberto e o vencido, só do próprio cliente', async () => {
      const novaDespesa = async (tenant: string) =>
        (
          await bancos[tenant].query(
            `INSERT INTO fin_despesas (tenant_id, data_compra, total_compra) VALUES ($1, '2026-01-01', 700) RETURNING id`,
            [tenant],
          )
        ).rows[0].id as number;
      const idA = await novaDespesa(tenantA);
      const idB = await novaDespesa(tenantB);
      const parcela = (
        tenant: string,
        despesa: number,
        n: number,
        valor: number,
        venc: string,
        status: string,
        pago: number | null,
      ) =>
        bancos[tenant].query(
          `INSERT INTO fin_despesas_parcelas (tenant_id, despesa_id, numero_parcela, valor, vencimento, status, valor_pago)
           VALUES ($1, $2, $3, $4, ${venc}, $5, $6)`,
          [tenant, despesa, n, valor, status, pago],
        );
      await parcela(tenantA, idA, 1, 250, 'CURRENT_DATE - 20', 'quitado', 250);
      await parcela(tenantA, idA, 2, 150, 'CURRENT_DATE - 2', 'aberto', null);
      await parcela(tenantA, idA, 3, 300, 'CURRENT_DATE + 10', 'aberto', null);
      await parcela(tenantB, idB, 1, 700, 'CURRENT_DATE - 2', 'aberto', null);

      const res = await api()
        .get('/api/v1/financeiro/despesas')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);
      const lista = (res.body.data ?? res.body) as { id: number }[];
      expect(lista.find((d) => d.id === idA)).toMatchObject({
        totalPago: 250,
        totalAberto: 450,
        totalVencido: 150,
      });
      // A despesa do cliente B (no banco dele) não aparece para o cliente A.
      // Cada banco tem a própria numeração, então a conferência é pela quantidade.
      expect(idB).toBeDefined();
      expect(lista).toHaveLength(1);
    });

    it('Consulta de Receitas: cada título traz o recebido, o em aberto e o vencido', async () => {
      const id = (
        await bancos[tenantA].query(
          `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES ($1, '2026-01-01', 600) RETURNING id`,
          [tenantA],
        )
      ).rows[0].id;
      const parcela = (
        n: number,
        valor: number,
        venc: string,
        status: string,
        recebido: number | null,
      ) =>
        bancos[tenantA].query(
          `INSERT INTO fin_receitas_parcelas (tenant_id, receita_id, numero_parcela, valor, vencimento, status, valor_recebido)
           VALUES ($1, $2, $3, $4, ${venc}, $5, $6)`,
          [tenantA, id, n, valor, status, recebido],
        );
      await parcela(1, 100, 'CURRENT_DATE - 10', 'quitado', 100);
      await parcela(2, 200, 'CURRENT_DATE - 1', 'aberto', null);
      await parcela(3, 300, 'CURRENT_DATE + 5', 'aberto', null);
      // Parcela excluída não conta.
      await parcela(4, 999, 'CURRENT_DATE - 3', 'aberto', null);
      await bancos[tenantA].query(
        `UPDATE fin_receitas_parcelas SET deleted_at = now() WHERE receita_id = $1 AND numero_parcela = 4`,
        [id],
      );

      const res = await api()
        .get('/api/v1/financeiro/receitas')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);
      const titulo = (res.body.data ?? res.body).find(
        (r: { id: number }) => r.id === id,
      );
      expect(titulo).toMatchObject({
        totalRecebido: 100,
        totalAberto: 500,
        totalVencido: 200,
      });
    });

    it('B não vê as receitas de A na listagem', async () => {
      const res = await api()
        .get('/api/v1/financeiro/receitas')
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);
      const ids = (res.body.data ?? res.body).map((r: { id: number }) => r.id);
      expect(ids).not.toContain(receitaA);
    });

    it('B recebe 404 ao ler, alterar ou excluir a receita de A', async () => {
      const auth = { Authorization: `Bearer ${tokenB}` };
      await api()
        .get(`/api/v1/financeiro/receitas/${receitaA}`)
        .set(auth)
        .expect(404);
      await api()
        .put(`/api/v1/financeiro/receitas/${receitaA}`)
        .set(auth)
        .send({ totalLiquido: 1 })
        .expect(404);
      await api()
        .delete(`/api/v1/financeiro/receitas/${receitaA}`)
        .set(auth)
        .expect(404);
      const { rows } = await bancos[tenantA].query(
        `SELECT total_liquido, deleted_at FROM fin_receitas WHERE id = $1`,
        [receitaA],
      );
      expect(Number(rows[0].total_liquido)).toBe(123);
      expect(rows[0].deleted_at).toBeNull();
    });

    it('tenantId e id enviados no corpo são ignorados', async () => {
      const res = await api()
        .post('/api/v1/financeiro/receitas')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          id: receitaA,
          tenantId: tenantA,
          data: '2026-02-02',
          totalLiquido: 7,
        })
        .expect(201);
      const criada = res.body.data ?? res.body;
      expect(criada.id).toBeDefined();
      // A receita nasce no banco do cliente B (cada banco tem a própria numeração);
      // a resposta não traz o tenant, então confere direto no banco.
      const { rows: nova } = await bancos[tenantB].query(
        `SELECT tenant_id FROM fin_receitas WHERE id = $1`,
        [criada.id],
      );
      expect(nova[0].tenant_id).toBe(tenantB);
      const { rows } = await bancos[tenantA].query(
        `SELECT tenant_id, total_liquido FROM fin_receitas WHERE id = $1`,
        [receitaA],
      );
      expect(rows[0].tenant_id).toBe(tenantA);
      expect(Number(rows[0].total_liquido)).toBe(123);
    });

    it('o banco recusa registro sem tenant (NOT NULL)', async () => {
      await expect(
        bancos[tenantA].query(
          `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES (NULL, '2026-01-01', 1)`,
        ),
      ).rejects.toThrow(/null value in column "tenant_id"/);
    });
  });

  const appUser = process.env.E2E_APP_DB_USER;
  (appUser ? describe : describe.skip)(
    'RLS no PostgreSQL (usuário restrito da aplicação)',
    () => {
      let appDb: Client;
      beforeAll(async () => {
        // RLS dentro do banco do cliente A (segunda camada, além do banco separado).
        const { rows } = await owner.query(
          `SELECT db_name FROM tenants WHERE id = $1`,
          [tenantA],
        );
        appDb = new Client({
          host: process.env.POSTGRES_HOST ?? 'localhost',
          port: Number(process.env.POSTGRES_PORT ?? 5432),
          user: appUser,
          password: process.env.E2E_APP_DB_PASSWORD,
          database: rows[0].db_name as string,
        });
        await appDb.connect();
      });
      afterAll(() => appDb?.end());

      const comoTenant = (tenantId: string) =>
        appDb.query(
          `SELECT set_config('app.tenant_id', $1, false), set_config('app.rls_bypass', 'off', false)`,
          [tenantId],
        );

      it('cada tenant só enxerga as próprias linhas, mesmo sem filtro na query', async () => {
        await comoTenant(tenantB);
        const { rows } = await appDb.query(
          `SELECT id FROM fin_receitas WHERE id = $1`,
          [receitaA],
        );
        expect(rows).toHaveLength(0);
        await comoTenant(tenantA);
        const own = await appDb.query(
          `SELECT id FROM fin_receitas WHERE id = $1`,
          [receitaA],
        );
        expect(own.rows).toHaveLength(1);
      });

      it('não deixa gravar linha em nome de outro tenant', async () => {
        await comoTenant(tenantB);
        await expect(
          appDb.query(
            `INSERT INTO fin_receitas (tenant_id, data, total_liquido) VALUES ($1, '2026-01-01', 1)`,
            [tenantA],
          ),
        ).rejects.toThrow(/row-level security/);
      });

      it('sem tenant definido, não enxerga nada', async () => {
        await appDb.query(
          `SELECT set_config('app.tenant_id', '', false), set_config('app.rls_bypass', 'off', false)`,
        );
        const { rows } = await appDb.query(
          `SELECT count(*)::int AS n FROM fin_receitas`,
        );
        expect(rows[0].n).toBe(0);
      });
    },
  );
});
