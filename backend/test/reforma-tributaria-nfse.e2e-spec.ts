/*
 * Etapa B: reforma tributária (IBS/CBS) na NFS-e.
 * Configuração da NFS-e por empresa (só com o Financeiro, só quem pode alterar,
 * senha criptografada) e campos da reforma no cadastro de pessoas.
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
import { decryptSecret } from '../src/common/security/secret-box';
import { apagarBancosDosClientes, criarBancosDosClientes } from './bancos-e2e';

const DB = process.env.E2E_POSTGRES_DB;
const d = DB ? describe : describe.skip;

const SENHA = 'Senha-E2E-123';
const randomDoc = () => Array.from({ length: 14 }, () => randomInt(10)).join('');

d('Reforma tributária na NFS-e (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = { com: randomDoc(), sem: randomDoc() };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const empresa: Record<string, number> = {};

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const banco = () => bancos[ids.com];
  const login = async (cnpj: string, usuario: string) =>
    corpo<{ accessToken: string }>(
      await api().post('/api/v1/auth/login').send({ cnpj, login: usuario, password: SENHA }).expect(200),
    ).accessToken;

  const configBase = {
    municipio: 'Porto Alegre',
    ambiente: 'homologacao',
    usuarioWebservice: 'usuario-ws',
    senhaWebservice: 'senha-ws-secreta',
    serieRps: '1',
    proximoNumeroRps: 10,
    aliquotaIss: 2.5,
    codigoServico: '17.14',
    finalidade: 0,
  };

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
    for (const [quem, modulo] of [['com', 'financeiro'], ['sem', 'administrativo']] as const) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E Reforma ${quem}`, docs[quem]],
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
    const perfil = (await banco().query(`INSERT INTO profiles (nome) VALUES ('Restrito') RETURNING id`)).rows[0].id;
    await banco().query(
      `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
       VALUES ('operador', 'operador', $1, 'operador', $2, true, false)`,
      [hash, perfil],
    );
    empresa.presumido = (
      await banco().query(
        `INSERT INTO empresas (razao_social, principal, regime_tributacao) VALUES ('Empresa Presumido', true, 'lucro_presumido') RETURNING id`,
      )
    ).rows[0].id;
    empresa.simples = (
      await banco().query(
        `INSERT INTO empresas (razao_social, regime_tributacao) VALUES ('Empresa Simples', 'simples') RETURNING id`,
      )
    ).rows[0].id;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.admin = await login(docs.com, 'admin');
    tokens.operador = await login(docs.com, 'operador');
    tokens.semFinanceiro = await login(docs.sem, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  describe('configuração da NFS-e', () => {
    it('cliente sem o Financeiro não acessa', async () => {
      await api().get('/api/v1/financeiro/config/nfse').set(como('semFinanceiro')).expect(403);
    });

    it('lista as empresas, ainda sem configuração', async () => {
      const lista = corpo<{ empresaId: number; simplesNacional: boolean; config: unknown }[]>(
        await api().get('/api/v1/financeiro/config/nfse').set(como('admin')).expect(200),
      );
      const simples = lista.find((e) => e.empresaId === empresa.simples)!;
      expect(simples.simplesNacional).toBe(true);
      expect(simples.config).toBeNull();
    });

    it('quem não pode alterar a configuração recebe 403', async () => {
      await api()
        .put(`/api/v1/financeiro/config/nfse/${empresa.presumido}`)
        .set(como('operador'))
        .send(configBase)
        .expect(403);
    });

    it('regime do Simples só vale para empresa do Simples, e é obrigatório nela', async () => {
      await api()
        .put(`/api/v1/financeiro/config/nfse/${empresa.presumido}`)
        .set(como('admin'))
        .send({ ...configBase, regimeApuracaoSn: 1 })
        .expect(400);
      await api()
        .put(`/api/v1/financeiro/config/nfse/${empresa.simples}`)
        .set(como('admin'))
        .send(configBase)
        .expect(400);
      await api()
        .put(`/api/v1/financeiro/config/nfse/${empresa.simples}`)
        .set(como('admin'))
        .send({ ...configBase, finalidade: 5, regimeApuracaoSn: 1 })
        .expect(400);
    });

    it('grava com IBS/CBS, guarda a senha criptografada e nunca a devolve', async () => {
      const salvo = corpo<{ senhaWebservice: string; regimeApuracaoSn: number; percentualTributosSn: number }>(
        await api()
          .put(`/api/v1/financeiro/config/nfse/${empresa.simples}`)
          .set(como('admin'))
          .send({ ...configBase, regimeApuracaoSn: 2, percentualTributosSn: 6 })
          .expect(200),
      );
      expect(salvo.senhaWebservice).not.toContain('senha-ws-secreta');
      expect(salvo.regimeApuracaoSn).toBe(2);
      expect(salvo.percentualTributosSn).toBe(6);
      const row = await banco().query(`SELECT senha_webservice FROM fin_config_nfse WHERE empresa_id = $1`, [empresa.simples]);
      expect(row.rows[0].senha_webservice.startsWith('enc:v1:')).toBe(true);

      // Gravar de novo com a senha mascarada mantém a senha guardada.
      await api()
        .put(`/api/v1/financeiro/config/nfse/${empresa.simples}`)
        .set(como('admin'))
        .send({ ...configBase, senhaWebservice: salvo.senhaWebservice, regimeApuracaoSn: 2 })
        .expect(200);
      const depois = await banco().query(`SELECT senha_webservice FROM fin_config_nfse WHERE empresa_id = $1`, [empresa.simples]);
      expect(decryptSecret(depois.rows[0].senha_webservice)).toBe('senha-ws-secreta');
    });
  });

  describe('cadastro de pessoas', () => {
    const pj = { tipo: 'pj', razaoSocial: 'Prefeitura E2E', cnpj: '' };

    it('operação com ente governamental exige o ente', async () => {
      await api().post('/api/v1/pessoas').set(como('admin')).send({ ...pj, operacaoEnteGov: '1' }).expect(400);
      await api()
        .post('/api/v1/pessoas')
        .set(como('admin'))
        .send({ ...pj, operacaoEnteGov: '1', enteGov: '9' })
        .expect(400);
    });

    it('grava os códigos da reforma e permite limpar', async () => {
      const criada = corpo<{ id: number }>(
        await api()
          .post('/api/v1/pessoas')
          .set(como('admin'))
          .send({ ...pj, operacaoEnteGov: '1', enteGov: '4', destinatarioServico: '3' })
          .expect(201),
      );
      const row = await banco().query(
        `SELECT operacao_ente_gov, ente_gov, destinatario_servico FROM pessoas WHERE id = $1`,
        [criada.id],
      );
      expect(row.rows[0]).toEqual({ operacao_ente_gov: 1, ente_gov: 4, destinatario_servico: 3 });

      await api()
        .put(`/api/v1/pessoas/${criada.id}`)
        .set(como('admin'))
        .send({ ...pj, operacaoEnteGov: '', enteGov: '', destinatarioServico: '0' })
        .expect(200);
      const limpa = await banco().query(
        `SELECT operacao_ente_gov, ente_gov, destinatario_servico FROM pessoas WHERE id = $1`,
        [criada.id],
      );
      expect(limpa.rows[0]).toEqual({ operacao_ente_gov: null, ente_gov: null, destinatario_servico: 0 });
    });
  });
});
