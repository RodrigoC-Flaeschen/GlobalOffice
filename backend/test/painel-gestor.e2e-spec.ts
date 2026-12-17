/*
 * Etapa E: Painel do gestor (Administrativo > Controladoria).
 * Módulo exigido, permissão da tela, blocos conforme os módulos contratados, e os
 * números do dia, dos alertas e do financeiro a partir de dados reais do cliente.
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
const hoje = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );

interface Painel {
  modulos: { juridico: boolean; financeiro: boolean };
  dia: {
    tipo: string;
    titulo: string;
    hora: string | null;
    quem: string | null;
  }[];
  alertas: { chave: string; quantidade: number; valor?: number }[];
  juridico: {
    prazosPendentes: { faixa: string; quantidade: number }[];
    processosAtivos: number;
  } | null;
  produtividade: {
    tarefas: { pessoa: string; emAberto: number; atrasadas: number }[];
    prazos: unknown[] | null;
  };
  financeiro: {
    receberVencidoPorFaixa: {
      faixa: string;
      quantidade: number;
      valor: number;
    }[];
    aReceberEmAberto: number;
  } | null;
}

d('Painel do gestor (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = {
    completo: randomDoc(),
    soAdm: randomDoc(),
    semAdm: randomDoc(),
  };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const login = async (cnpj: string, usuario: string) =>
    corpo<{ accessToken: string }>(
      await api()
        .post('/api/v1/auth/login')
        .send({ cnpj, login: usuario, password: SENHA })
        .expect(200),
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
    const modulos = {
      completo: ['administrativo', 'juridico', 'financeiro'],
      soAdm: ['administrativo'],
      semAdm: ['juridico'],
    } as const;
    for (const quem of Object.keys(modulos) as (keyof typeof modulos)[]) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E Painel ${quem}`, docs[quem]],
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
    const b = bancos[ids.completo];
    // Operador sem a permissão da tela.
    const perfil = (
      await b.query(
        `INSERT INTO profiles (nome) VALUES ('Sem painel') RETURNING id`,
      )
    ).rows[0].id;
    await b.query(
      `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
       VALUES ('operador', 'operador', $1, 'operador', $2, true, false)`,
      [hash, perfil],
    );
    const dia = hoje();
    // Dados do cliente completo.
    await b.query(
      `INSERT INTO tarefas (assunto, prazo, executor, situacao) VALUES
         ('Revisar contrato', $1, NULL, 'em-andamento'),
         ('Tarefa atrasada', $1::date - 3, 'Ana', 'em-andamento'),
         ('Tarefa pronta', $1::date - 3, 'Ana', 'concluida')`,
      [dia],
    );
    await b.query(
      `INSERT INTO agenda_geral (data, hora_inicio, compromisso, executor) VALUES ($1, '09:30', 'Reunião com cliente', 'Bia')`,
      [dia],
    );
    await b.query(
      `INSERT INTO cronometros (inicio, status) VALUES (now() - interval '13 hours', 'em-andamento')`,
    );
    const receita = (
      await b.query(
        `INSERT INTO fin_receitas (data) VALUES ($1) RETURNING id`,
        [dia],
      )
    ).rows[0].id;
    await b.query(
      `INSERT INTO fin_receitas_parcelas (receita_id, numero_parcela, valor, vencimento, status) VALUES
         ($1, 1, 150.50, $2::date - 40, 'aberto'),
         ($1, 2, 200, $2::date + 10, 'aberto'),
         ($1, 3, 99, $2::date - 5, 'pago')`,
      [receita, dia],
    );
    const processo = (
      await b.query(
        `INSERT INTO jur_processos (numero) VALUES ('0001234-56.2026.8.21.0001') RETURNING id`,
      )
    ).rows[0].id;
    await b.query(
      `INSERT INTO jur_prazos (processo_id, prazo_fatal, horario_fatal) VALUES ($1, $2, '17:00'), ($1, $2::date - 2, NULL)`,
      [processo, dia],
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.completo = await login(docs.completo, 'admin');
    tokens.operador = await login(docs.completo, 'operador');
    tokens.soAdm = await login(docs.soAdm, 'admin');
    tokens.semAdm = await login(docs.semAdm, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('sem o Administrativo não acessa; sem a permissão da tela também não', async () => {
    await api().get('/api/v1/painel-gestor').set(como('semAdm')).expect(403);
    await api().get('/api/v1/painel-gestor').set(como('operador')).expect(403);
    const menu = JSON.stringify(
      corpo(
        await api().get('/api/v1/me/menu').set(como('completo')).expect(200),
      ),
    );
    expect(menu).toContain('/administrativo/controladoria/painel-gestor');
  });

  it('só com o Administrativo, os blocos de Jurídico e Financeiro não vêm', async () => {
    const p = corpo<Painel>(
      await api().get('/api/v1/painel-gestor').set(como('soAdm')).expect(200),
    );
    expect(p.modulos).toEqual({ juridico: false, financeiro: false });
    expect(p.juridico).toBeNull();
    expect(p.financeiro).toBeNull();
    expect(p.produtividade.prazos).toBeNull();
    expect(p.alertas.map((a) => a.chave)).toEqual([
      'tarefas-sem-responsavel',
      'cronometros-abertos',
    ]);
    expect(p.dia).toEqual([]); // o banco deste cliente está vazio
  });

  it('com tudo contratado: o dia, os alertas e os números batem com os dados', async () => {
    const p = corpo<Painel>(
      await api()
        .get('/api/v1/painel-gestor')
        .set(como('completo'))
        .expect(200),
    );
    expect(p.dia.map((i) => [i.hora, i.tipo])).toEqual([
      ['09:30', 'agenda'],
      ['17:00', 'prazo'],
      [null, 'tarefa'],
    ]);
    const alerta = (chave: string) => p.alertas.find((a) => a.chave === chave);
    expect(alerta('tarefas-sem-responsavel')?.quantidade).toBe(1);
    expect(alerta('cronometros-abertos')?.quantidade).toBe(1);
    expect(alerta('receber-vencido')).toMatchObject({
      quantidade: 1,
      valor: 150.5,
    });
    expect(alerta('prazos-vencidos')?.quantidade).toBe(1);
    expect(p.juridico?.processosAtivos).toBe(1);
    expect(
      p.juridico?.prazosPendentes.find((f) => f.faixa === 'Hoje')?.quantidade,
    ).toBe(1);
    expect(p.financeiro?.aReceberEmAberto).toBe(350.5);
    expect(
      p.financeiro?.receberVencidoPorFaixa.find(
        (f) => f.faixa === '31 a 60 dias',
      ),
    ).toMatchObject({ quantidade: 1, valor: 150.5 });
    expect(
      p.produtividade.tarefas.find((t) => t.pessoa === 'Ana'),
    ).toMatchObject({ emAberto: 1, atrasadas: 1 });
  });
});
