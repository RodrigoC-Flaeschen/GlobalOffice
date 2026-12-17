/*
 * Testes de integração do cadastro de processos (Jurídico, etapa 2).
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

d('Jurídico: cadastro de processos (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docJur = randomDoc();
  const docFin = randomDoc();
  const docJur2 = randomDoc();
  let jur: string;
  let jur2: string;
  let fin: string;
  let perfilOperador: number;
  const tokens: Record<string, string> = {};
  const ids: Record<string, number> = {};

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = (res: request.Response) => res.body.data ?? res.body;
  const banco = () => bancos[jur];
  const novoProcesso = async (dados: Record<string, unknown>, status = 201) =>
    corpo(
      await api()
        .post('/api/v1/juridico/processos')
        .set(como('admin'))
        .send(dados)
        .expect(status),
    );
  type Linha = {
    id: number;
    pasta: string;
    numero: string;
    cliente: string;
    adverso: string;
    foro: string;
  };
  const listar = async (query: Record<string, unknown>) =>
    corpo(
      await api()
        .get('/api/v1/juridico/processos')
        .query(query)
        .set(como('admin'))
        .expect(200),
    ) as { data: Linha[]; pagination: { total: number } };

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
    const novoCliente = async (nome: string, doc: string, modulo: string) => {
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
      return id;
    };
    jur = await novoCliente('E2E Processos', docJur, 'juridico');
    fin = await novoCliente('E2E Processos Fin', docFin, 'financeiro');
    jur2 = await novoCliente('E2E Processos B', docJur2, 'juridico');
    bancos = await criarBancosDosClientes(DB!, [jur, fin, jur2]);
    const hash = await bcrypt.hash(SENHA, 10);
    const usuario = async (id: string, login: string, tipo: string) =>
      (
        await bancos[id].query(
          `INSERT INTO users (nome, login, senha_hash, tipo, is_active, is_controller)
           VALUES ($1, $1, $2, $3, true, false) RETURNING id`,
          [login, hash, tipo],
        )
      ).rows[0].id as string;
    await usuario(jur, 'admin', 'gerente');
    const operador = await usuario(jur, 'operador', 'operador');
    // Perfil do operador: no começo só vê o Cadastro de processos.
    perfilOperador = (
      await bancos[jur].query(
        `INSERT INTO profiles (nome) VALUES ('Operador de processos') RETURNING id`,
      )
    ).rows[0].id as number;
    await bancos[jur].query(
      `INSERT INTO permissions (profile_id, module_code, can_view) VALUES ($1, 'processos-cadastro', true)`,
      [perfilOperador],
    );
    await bancos[jur].query(`UPDATE users SET perfil_id = $1 WHERE id = $2`, [
      perfilOperador,
      operador,
    ]);
    await usuario(fin, 'admin', 'gerente');
    await usuario(jur2, 'admin', 'gerente');

    const item = async (tipo: string, descricao: string) =>
      (
        await banco().query(
          `INSERT INTO tabelas_itens (tipo, descricao) VALUES ($1, $2) RETURNING id`,
          [tipo, descricao],
        )
      ).rows[0].id as number;
    ids.acao = await item('tipos-acao', 'Reclamação trabalhista');
    ids.materia = await item('materias', 'Trabalhista');
    ids.qualificacao = await item('qualificacoes', 'Reclamante');
    const pessoa = async (nome: string) =>
      (
        await banco().query(
          `INSERT INTO pessoas (tipo, nome) VALUES ('pf', $1) RETURNING id`,
          [nome],
        )
      ).rows[0].id as number;
    ids.cliente1 = await pessoa('Maria Cliente E2E');
    ids.cliente2 = await pessoa('João Cliente E2E');
    ids.adverso = await pessoa('Empresa Adversa E2E');
    ids.advogado = (
      await banco().query(
        `INSERT INTO advogados (nome, oab) VALUES ('Dra. Ana E2E', 'SP1') RETURNING id`,
      )
    ).rows[0].id as number;
    ids.foroUsado = (
      await banco().query(
        `INSERT INTO jur_foros (descricao, uf) VALUES ('Foro usado E2E', 'SP') RETURNING id`,
      )
    ).rows[0].id as number;
    ids.foroLivre = (
      await banco().query(
        `INSERT INTO jur_foros (descricao, uf) VALUES ('Foro livre E2E', 'SP') RETURNING id`,
      )
    ).rows[0].id as number;
    await banco().query(
      `INSERT INTO jur_pastas_automaticas (prefixo, contador, tamanho, padrao) VALUES ('PJ-', 0, 5, true)`,
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const login = async (cnpj: string, user: string) =>
      corpo(
        await api()
          .post('/api/v1/auth/login')
          .send({ cnpj, login: user, password: SENHA })
          .expect(200),
      ).accessToken as string;
    tokens.admin = await login(docJur, 'admin');
    tokens.operador = await login(docJur, 'operador');
    tokens.fin = await login(docFin, 'admin');
    tokens.outro = await login(docJur2, 'admin');
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, [jur, fin, jur2]);
      await central.end();
    }
  });

  it('cliente sem Jurídico recebe 403', async () => {
    await api().get('/api/v1/juridico/processos').set(como('fin')).expect(403);
    await api()
      .post('/api/v1/juridico/processos')
      .set(como('fin'))
      .send({})
      .expect(403);
  });

  it('cadastra com pasta automática e guarda valores sem perder centavos', async () => {
    const p = await novoProcesso({
      pastaAutomatica: true,
      numero: '0001234-56.2026.5.02.0001',
      acaoId: ids.acao,
      materiaId: ids.materia,
      foroId: ids.foroUsado,
      uf: 'SP',
      dataAjuizamento: '2026-03-10',
      valorCausa: 1234567.89,
    });
    expect(p.pasta).toBe('PJ-00001');
    expect(Number(p.valorCausa)).toBe(1234567.89);
    expect(p.foro.descricao).toBe('Foro usado E2E');
    ids.processo = p.id;

    const segundo = await novoProcesso({
      pastaAutomatica: true,
      numero: '0009999-11.2026.8.26.0100',
    });
    expect(segundo.pasta).toBe('PJ-00002');
    ids.processo2 = segundo.id;
  });

  it('não deixa repetir pasta nem número (mesmo com outra pontuação)', async () => {
    const pasta = await api()
      .post('/api/v1/juridico/processos')
      .set(como('admin'))
      .send({ pasta: 'pj-00001' })
      .expect(409);
    expect(JSON.stringify(pasta.body)).toMatch(/pasta/);
    const numero = await api()
      .post('/api/v1/juridico/processos')
      .set(como('admin'))
      .send({ numero: '00012345620265020001' })
      .expect(409);
    expect(JSON.stringify(numero.body)).toMatch(/número/);
  });

  it('recusa item de outra tabela, foro inexistente e campos protegidos', async () => {
    await novoProcesso({ acaoId: ids.materia }, 400);
    await novoProcesso({ foroId: 999999 }, 400);
    await novoProcesso({ uf: 'Paraná' }, 400);
    await novoProcesso({ id: 5 }, 400);
    await novoProcesso({ valorCausa: 10.555 }, 400);
  });

  it('partes: o primeiro de cada lado é o principal e aparece na lista', async () => {
    const url = `/api/v1/juridico/processos/${ids.processo}/partes`;
    const c1 = corpo(
      await api()
        .post(url)
        .set(como('admin'))
        .send({
          polo: 'cliente',
          pessoaId: ids.cliente1,
          qualificacaoId: ids.qualificacao,
        })
        .expect(201),
    );
    expect(c1.principal).toBe(true);
    await api()
      .post(url)
      .set(como('admin'))
      .send({ polo: 'contraria', pessoaId: ids.adverso })
      .expect(201);
    // A mesma pessoa duas vezes do mesmo lado é recusada.
    await api()
      .post(url)
      .set(como('admin'))
      .send({ polo: 'cliente', pessoaId: ids.cliente1 })
      .expect(409);
    // Qualificação de outra tabela é recusada.
    await api()
      .post(url)
      .set(como('admin'))
      .send({
        polo: 'cliente',
        pessoaId: ids.cliente2,
        qualificacaoId: ids.acao,
      })
      .expect(400);

    let lista = await listar({ busca: 'Maria Cliente' });
    expect(lista.data.map((l) => [l.pasta, l.cliente, l.adverso])).toEqual([
      ['PJ-00001', 'Maria Cliente E2E', 'Empresa Adversa E2E'],
    ]);

    // Novo principal troca o anterior.
    const c2 = corpo(
      await api()
        .post(url)
        .set(como('admin'))
        .send({ polo: 'cliente', pessoaId: ids.cliente2, principal: true })
        .expect(201),
    );
    lista = await listar({ busca: 'PJ-00001' });
    expect(lista.data[0].cliente).toBe('João Cliente E2E');

    // Saiu o principal: o mais antigo do mesmo lado assume.
    await api().delete(`${url}/${c2.id}`).set(como('admin')).expect(200);
    lista = await listar({ busca: 'PJ-00001' });
    expect(lista.data[0].cliente).toBe('Maria Cliente E2E');

    const detalhe = corpo(
      await api()
        .get(`/api/v1/juridico/processos/${ids.processo}`)
        .set(como('admin'))
        .expect(200),
    );
    expect(detalhe.partes).toHaveLength(2);
    expect(detalhe.partes[0].pessoa.nome).toBe('Maria Cliente E2E');
  });

  it('busca pelo número só com os dígitos', async () => {
    const lista = await listar({ busca: '00012345620265020001' });
    expect(lista.data.map((l) => l.id)).toEqual([ids.processo]);
  });

  it('advogados: inclui, não repete e filtra a lista', async () => {
    const url = `/api/v1/juridico/processos/${ids.processo}/advogados`;
    const v = corpo(
      await api()
        .post(url)
        .set(como('admin'))
        .send({ advogadoId: ids.advogado, classificacao: 'titular' })
        .expect(201),
    );
    await api()
      .post(url)
      .set(como('admin'))
      .send({ advogadoId: ids.advogado })
      .expect(409);
    await api()
      .put(`${url}/${v.id}`)
      .set(como('admin'))
      .send({ classificacao: 'revisor' })
      .expect(200);
    await api()
      .post(url)
      .set(como('admin'))
      .send({ advogadoId: 999999 })
      .expect(400);
    const lista = await listar({ advogadoId: ids.advogado });
    expect(lista.data.map((l) => l.id)).toEqual([ids.processo]);
  });

  it('captura pelo robô: marca, desmarca e filtra', async () => {
    await api()
      .patch(`/api/v1/juridico/processos/${ids.processo2}/captura`)
      .set(como('admin'))
      .send({ capturaRobo: false })
      .expect(200);
    const desmarcados = await listar({ captura: 'desmarcados' });
    expect(desmarcados.data.map((l) => l.id)).toEqual([ids.processo2]);
  });

  it('encerrar tira dos ativos; reabrir devolve', async () => {
    const url = `/api/v1/juridico/processos/${ids.processo2}/encerramento`;
    await api()
      .patch(url)
      .set(como('admin'))
      .send({ encerrado: true, data: '2026-12-01' })
      .expect(200);
    expect((await listar({})).data.map((l) => l.id)).not.toContain(
      ids.processo2,
    );
    expect(
      (await listar({ situacao: 'encerrados' })).data.map((l) => l.id),
    ).toEqual([ids.processo2]);
    await api()
      .patch(url)
      .set(como('admin'))
      .send({ encerrado: false })
      .expect(200);
    expect((await listar({})).data.map((l) => l.id)).toContain(ids.processo2);
  });

  it('foros: relatório dos que nenhum processo usa', async () => {
    const res = corpo(
      await api()
        .get('/api/v1/juridico/foros')
        .query({ situacao: 'sem-uso', busca: 'E2E' })
        .set(como('admin'))
        .expect(200),
    );
    expect(res.data.map((f: { descricao: string }) => f.descricao)).toEqual([
      'Foro livre E2E',
    ]);
  });

  it('excluir: some dos ativos, aparece em excluídos e libera a pasta', async () => {
    await api()
      .delete(`/api/v1/juridico/processos/${ids.processo2}`)
      .set(como('admin'))
      .expect(200);
    await api()
      .get(`/api/v1/juridico/processos/${ids.processo2}`)
      .set(como('admin'))
      .expect(404);
    expect(
      (await listar({ situacao: 'excluidos' })).data.map((l) => l.id),
    ).toEqual([ids.processo2]);
    await novoProcesso({ pasta: 'PJ-00002' });
  });

  it('rótulos dos campos: só o administrador muda, e pasta nunca some', async () => {
    const url = '/api/v1/juridico/processos/config-campos';
    const mudanca = {
      campos: [
        { campo: 'acao', rotulo: 'Natureza', visivel: true },
        { campo: 'relator', rotulo: null, visivel: false },
        { campo: 'pasta', rotulo: 'Pasta', visivel: false },
      ],
    };
    await api().put(url).set(como('operador')).send(mudanca).expect(403);
    await api()
      .put(url)
      .set(como('admin'))
      .send({ campos: [{ campo: 'senha', visivel: true }] })
      .expect(400);
    await api().put(url).set(como('admin')).send(mudanca).expect(200);
    const campos = corpo(
      await api().get(url).set(como('operador')).expect(200),
    ) as {
      campo: string;
      rotulo: string;
      visivel: boolean;
    }[];
    const campo = (c: string) => campos.find((x) => x.campo === c)!;
    expect(campo('acao').rotulo).toBe('Natureza');
    expect(campo('relator').visivel).toBe(false);
    expect(campo('pasta').visivel).toBe(true);
  });

  it('perfil do operador: só grava processo com incluir, alterar e excluir liberados', async () => {
    await api()
      .post('/api/v1/juridico/processos')
      .set(como('operador'))
      .send({ pasta: 'OPER-1', tipo: 'judicial' })
      .expect(403);
    await api()
      .get('/api/v1/juridico/processos')
      .set(como('operador'))
      .expect(200);
    await bancos[jur].query(
      `UPDATE permissions SET can_create = true, can_edit = true, can_delete = true
        WHERE profile_id = $1 AND module_code = 'processos-cadastro'`,
      [perfilOperador],
    );
    const criado = corpo(
      await api()
        .post('/api/v1/juridico/processos')
        .set(como('operador'))
        .send({ pasta: 'OPER-1', tipo: 'judicial' })
        .expect(201),
    ) as { id: number };
    await api()
      .put(`/api/v1/juridico/processos/${criado.id}`)
      .set(como('operador'))
      .send({ objeto: 'Alterado pelo operador' })
      .expect(200);
    await api()
      .delete(`/api/v1/juridico/processos/${criado.id}`)
      .set(como('operador'))
      .expect(200);
  });

  it('outro cliente com Jurídico não vê nem mexe nos processos deste', async () => {
    const numero = '7654321-00.2026.1.00.0001';
    const meu = (await novoProcesso({
      pasta: 'ISO-1',
      numero,
      tipo: 'judicial',
    })) as { id: number };
    const outro = como('outro');
    const url = `/api/v1/juridico/processos/${meu.id}`;

    // O banco do outro cliente está vazio: nada aparece e o id não existe lá.
    const lista = corpo(
      await api()
        .get('/api/v1/juridico/processos')
        .query({ situacao: 'todos' })
        .set(outro)
        .expect(200),
    ) as { data: Linha[] };
    expect(lista.data).toHaveLength(0);
    await api().get(url).set(outro).expect(404);
    await api().put(url).set(outro).send({ objeto: 'x' }).expect(404);
    await api()
      .patch(`${url}/encerramento`)
      .set(outro)
      .send({ encerrado: true })
      .expect(404);
    await api()
      .post(`${url}/partes`)
      .set(outro)
      .send({ polo: 'cliente', pessoaId: ids.cliente1 })
      .expect(404);
    await api()
      .post(`${url}/advogados`)
      .set(outro)
      .send({ advogadoId: ids.advogado, classificacao: 'titular' })
      .expect(404);
    await api().delete(url).set(outro).expect(404);

    // A mesma pasta e o mesmo número podem existir no outro cliente.
    await api()
      .post('/api/v1/juridico/processos')
      .set(outro)
      .send({ pasta: 'ISO-1', numero, tipo: 'judicial' })
      .expect(201);

    // Os nomes dos campos mudados neste cliente não valem para o outro.
    const campos = corpo(
      await api()
        .get('/api/v1/juridico/processos/config-campos')
        .set(outro)
        .expect(200),
    ) as { campo: string; rotulo: string; visivel: boolean }[];
    expect(campos.find((c) => c.campo === 'acao')!.rotulo).not.toBe('Natureza');
    expect(campos.find((c) => c.campo === 'relator')!.visivel).toBe(true);

    // E o processo deste cliente continua intacto.
    const aqui = corpo(await api().get(url).set(como('admin')).expect(200)) as {
      pasta: string;
      dataEncerramento: string | null;
    };
    expect(aqui.pasta).toBe('ISO-1');
    expect(aqui.dataEncerramento).toBeNull();
  });
});
