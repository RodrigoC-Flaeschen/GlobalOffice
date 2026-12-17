/*
 * Etapa C: Controle de ponto (Administrativo).
 * Módulo contratado, cada um vê só o próprio ponto, a regra da batida fora da grade
 * ou do local, ajustes e abonos do gestor e os totais da folha.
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

/** Escritório em Porto Alegre; o "longe" fica a uns 10 km. */
const ESCRITORIO = { latitude: -30.0277, longitude: -51.2287 };
const LONGE = { latitude: -30.1177, longitude: -51.2287 };

d('Controle de ponto (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = { com: randomDoc(), sem: randomDoc() };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const usuarios: Record<string, string> = {};
  let gradeId: number;

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const banco = () => bancos[ids.com];
  const login = async (cnpj: string, usuario: string) =>
    corpo<{ accessToken: string }>(
      await api()
        .post('/api/v1/auth/login')
        .send({ cnpj, login: usuario, password: SENHA })
        .expect(200),
    ).accessToken;
  const configurar = (regraFora: string, local = ESCRITORIO) =>
    api()
      .put('/api/v1/ponto/config')
      .set(como('admin'))
      .send({ ...local, raioMetros: 300, regraFora })
      .expect(200);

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
    for (const [quem, modulo] of [
      ['com', 'administrativo'],
      ['sem', 'financeiro'],
    ] as const) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E Ponto ${quem}`, docs[quem]],
        )
      ).rows[0].id as string;
      await central.query(
        `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
        [id, modulo],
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
    // Operador com perfil que só consulta o próprio ponto.
    const perfil = (
      await banco().query(
        `INSERT INTO profiles (nome) VALUES ('Restrito') RETURNING id`,
      )
    ).rows[0].id;
    await banco().query(
      `INSERT INTO permissions (profile_id, module_code, can_view) VALUES ($1, 'ponto-consulta', true)`,
      [perfil],
    );
    usuarios.operador = (
      await banco().query(
        `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
         VALUES ('operador', 'operador', $1, 'operador', $2, true, false) RETURNING id`,
        [hash, perfil],
      )
    ).rows[0].id;
    usuarios.admin = (
      await banco().query(`SELECT id FROM users WHERE login = 'admin'`)
    ).rows[0].id;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.admin = await login(docs.com, 'admin');
    tokens.operador = await login(docs.com, 'operador');
    tokens.semAdministrativo = await login(docs.sem, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('cliente sem o Administrativo não registra ponto', async () => {
    await api()
      .get('/api/v1/ponto/hoje')
      .set(como('semAdministrativo'))
      .expect(403);
    await api()
      .post('/api/v1/ponto/registrar')
      .set(como('semAdministrativo'))
      .send({})
      .expect(403);
  });

  it('o menu do Administrativo traz as telas do Controle de Ponto', async () => {
    const menu = JSON.stringify(
      corpo(await api().get('/api/v1/me/menu').set(como('admin')).expect(200)),
    );
    for (const chave of [
      'ponto-consulta',
      'ponto-ajustes',
      'grade-horarios',
      'ponto-config',
    ])
      expect(menu).toContain(chave);
  });

  describe('grades de horários', () => {
    const grade = {
      titulo: 'Comercial',
      turnos: [
        { entrada: '08:00', saida: '12:00' },
        { entrada: '13:00', saida: '18:00' },
        { entrada: null, saida: null },
      ],
      toleranciaMin: 10,
      extraSabado: false,
      extraDomingo: false,
      extraFeriado: false,
    };

    it('o gestor cadastra; o operador sem permissão não', async () => {
      await api()
        .post('/api/v1/ponto/grades')
        .set(como('operador'))
        .send(grade)
        .expect(403);
      gradeId = corpo<{ id: number }>(
        await api()
          .post('/api/v1/ponto/grades')
          .set(como('admin'))
          .send(grade)
          .expect(201),
      ).id;
      await api()
        .post('/api/v1/ponto/grades')
        .set(como('admin'))
        .send(grade)
        .expect(409);
    });

    it('recusa turno com a saída antes da entrada', async () => {
      await api()
        .post('/api/v1/ponto/grades')
        .set(como('admin'))
        .send({
          ...grade,
          titulo: 'Errada',
          turnos: [{ entrada: '12:00', saida: '08:00' }],
        })
        .expect(400);
    });

    it('renomear leva junto os usuários; grade em uso não é excluída', async () => {
      await banco().query(
        `UPDATE users SET grade_horario = 'Comercial' WHERE id = $1`,
        [usuarios.operador],
      );
      await api()
        .put(`/api/v1/ponto/grades/${gradeId}`)
        .set(como('admin'))
        .send({ ...grade, titulo: 'Comercial 9h' })
        .expect(200);
      const { rows } = await banco().query(
        `SELECT grade_horario FROM users WHERE id = $1`,
        [usuarios.operador],
      );
      expect(rows[0].grade_horario).toBe('Comercial 9h');
      const res = await api()
        .delete(`/api/v1/ponto/grades/${gradeId}`)
        .set(como('admin'))
        .expect(409);
      expect(res.body.message).toContain('em uso');
    });
  });

  describe('batida fora do local permitido', () => {
    it('só o gestor altera as configurações', async () => {
      await api()
        .put('/api/v1/ponto/config')
        .set(como('operador'))
        .send({ ...ESCRITORIO, raioMetros: 300, regraFora: 'permite' })
        .expect(403);
    });

    it('regra "não deixar registrar": recusa a batida longe do escritório', async () => {
      await configurar('bloqueia');
      const res = await api()
        .post('/api/v1/ponto/registrar')
        .set(como('operador'))
        .send(LONGE)
        .expect(400);
      expect(res.body.message).toContain('fora do local permitido');
    });

    it('regra "pedir autorização": a batida fica pendente até o gestor decidir', async () => {
      await configurar('autorizacao');
      const r = corpo<{ id: number; situacao: string }>(
        await api()
          .post('/api/v1/ponto/registrar')
          .set(como('operador'))
          .send({})
          .expect(201),
      );
      expect(r.situacao).toBe('pendente');

      await api()
        .get('/api/v1/ponto/pendentes')
        .set(como('operador'))
        .expect(403);
      const pendentes = corpo<{ id: number }[]>(
        await api()
          .get('/api/v1/ponto/pendentes')
          .set(como('admin'))
          .expect(200),
      );
      expect(pendentes.map((p) => p.id)).toContain(r.id);

      await api()
        .put(`/api/v1/ponto/registros/${r.id}/situacao`)
        .set(como('admin'))
        .send({ situacao: 'valida' })
        .expect(200);
      const hoje = corpo<{ batidas: { id: number; situacao: string }[] }>(
        await api().get('/api/v1/ponto/hoje').set(como('operador')).expect(200),
      );
      expect(hoje.batidas.find((b) => b.id === r.id)?.situacao).toBe('valida');
    });

    it('regra "registrar normalmente": vale, com o motivo anotado', async () => {
      await configurar('permite');
      const r = corpo<{ situacao: string; avisos: string[] }>(
        await api()
          .post('/api/v1/ponto/registrar')
          .set(como('operador'))
          .send(LONGE)
          .expect(201),
      );
      expect(r.situacao).toBe('valida');
      expect(r.avisos).toContain('Fora do local permitido');
    });

    it('perto do escritório não há aviso de local', async () => {
      const r = corpo<{ avisos: string[] }>(
        await api()
          .post('/api/v1/ponto/registrar')
          .set(como('operador'))
          .send(ESCRITORIO)
          .expect(201),
      );
      expect(r.avisos).not.toContain('Fora do local permitido');
    });
  });

  describe('consulta, ajustes e folha', () => {
    const de = '2026-12-14'; // segunda-feira
    const ate = '2026-12-15'; // terça-feira

    it('o operador vê só o próprio ponto e não faz ajustes', async () => {
      await api()
        .get('/api/v1/ponto/registros')
        .query({ de, ate, userId: usuarios.admin })
        .set(como('operador'))
        .expect(403);
      await api()
        .get('/api/v1/ponto/registros')
        .query({ de, ate })
        .set(como('operador'))
        .expect(200);
      await api()
        .post('/api/v1/ponto/registros')
        .set(como('operador'))
        .send({
          userId: usuarios.operador,
          dataHora: '2026-12-14T08:00:00-03:00',
          motivo: 'x',
        })
        .expect(403);
      const acesso = corpo<{ verTodos: boolean }>(
        await api()
          .get('/api/v1/ponto/acesso')
          .set(como('operador'))
          .expect(200),
      );
      expect(acesso.verTodos).toBe(false);
    });

    it('o gestor inclui batidas e abona um turno; a folha soma certo', async () => {
      for (const hora of ['08:00', '12:00', '13:00', '17:00'])
        await api()
          .post('/api/v1/ponto/registros')
          .set(como('admin'))
          .send({
            userId: usuarios.operador,
            dataHora: `${de}T${hora}:00-03:00`,
            motivo: 'Esqueceu de registrar',
          })
          .expect(201);
      const abono = {
        userId: usuarios.operador,
        data: ate,
        turno: 2,
        tipoAbono: 'Atestado médico',
      };
      await api()
        .post('/api/v1/ponto/abonos')
        .set(como('admin'))
        .send(abono)
        .expect(201);
      await api()
        .post('/api/v1/ponto/abonos')
        .set(como('admin'))
        .send(abono)
        .expect(409);

      const folha = corpo<{
        dias: {
          data: string;
          trabalhado: number;
          abonado: number;
          previsto: number;
          saldo: number;
        }[];
        totais: {
          trabalhado: number;
          abonado: number;
          previsto: number;
          saldo: number;
        };
      }>(
        await api()
          .get('/api/v1/ponto/folha')
          .query({ de, ate, userId: usuarios.operador })
          .set(como('admin'))
          .expect(200),
      );
      // Grade 08–12 e 13–18: 9h previstas por dia. Segunda: 8h trabalhadas. Terça: tarde abonada (5h).
      expect(folha.dias[0]).toMatchObject({
        trabalhado: 480,
        abonado: 0,
        previsto: 540,
        saldo: -60,
      });
      expect(folha.dias[1]).toMatchObject({
        trabalhado: 0,
        abonado: 300,
        previsto: 540,
        saldo: -240,
      });
      expect(folha.totais).toEqual({
        trabalhado: 480,
        abonado: 300,
        previsto: 1080,
        saldo: -300,
      });

      // O operador vê a mesma folha (é o ponto dele).
      const propria = corpo<{ totais: { saldo: number } }>(
        await api()
          .get('/api/v1/ponto/folha')
          .query({ de, ate })
          .set(como('operador'))
          .expect(200),
      );
      expect(propria.totais.saldo).toBe(-300);
    });

    it('a batida alterada guarda o motivo e quem alterou; a excluída sai da folha', async () => {
      const batidas = corpo<{ id: number; hora: string }[]>(
        await api()
          .get('/api/v1/ponto/registros')
          .query({ de, ate: de, userId: usuarios.operador })
          .set(como('admin'))
          .expect(200),
      );
      const saida = batidas.find((b) => b.hora === '17:00')!;
      await api()
        .put(`/api/v1/ponto/registros/${saida.id}`)
        .set(como('admin'))
        .send({ dataHora: `${de}T18:00:00-03:00`, motivo: 'Saiu às 18h' })
        .expect(200);
      const depois = corpo<
        {
          id: number;
          hora: string;
          motivo: string;
          alteradoPor: string;
          origem: string;
        }[]
      >(
        await api()
          .get('/api/v1/ponto/registros')
          .query({ de, ate: de, userId: usuarios.operador })
          .set(como('admin'))
          .expect(200),
      );
      expect(depois.find((b) => b.id === saida.id)).toMatchObject({
        hora: '18:00',
        motivo: 'Saiu às 18h',
        alteradoPor: 'admin',
        origem: 'ajuste',
      });

      await api()
        .delete(`/api/v1/ponto/registros/${saida.id}`)
        .set(como('admin'))
        .expect(204);
      const folha = corpo<{
        dias: { incompleto: boolean; trabalhado: number }[];
      }>(
        await api()
          .get('/api/v1/ponto/folha')
          .query({ de, ate: de, userId: usuarios.operador })
          .set(como('admin'))
          .expect(200),
      );
      expect(folha.dias[0]).toMatchObject({
        incompleto: true,
        trabalhado: 240,
      });
    });

    it('período longo demais ou invertido é recusado', async () => {
      await api()
        .get('/api/v1/ponto/folha')
        .query({ de: '2026-01-01', ate: '2026-06-30' })
        .set(como('admin'))
        .expect(400);
      await api()
        .get('/api/v1/ponto/folha')
        .query({ de: ate, ate: de })
        .set(como('admin'))
        .expect(400);
    });
  });
});
