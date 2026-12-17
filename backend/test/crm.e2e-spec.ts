/*
 * Etapa D: CRM (Administrativo, módulo exclusivo).
 * Recurso ligado por cliente, permissões, funil (mover, perder, reabrir), converter em
 * cliente sem duplicar o cadastro, estágios, mensagens padrão e envio.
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

interface Estagio {
  id: number;
  nome: string;
  ativo: boolean;
  fechamento: string | null;
  cor: string;
}
interface Lead {
  id: number;
  estagioId: number;
  responsavelId: string | null;
  pessoaId: number | null;
  motivoPerda: string | null;
  fechadoEm: string | null;
  historico: { tipo: string; texto: string }[];
}

d('CRM (e2e)', () => {
  let app: INestApplication;
  let central: Client;
  let bancos: Record<string, Client> = {};
  const docs = { com: randomDoc(), sem: randomDoc(), outro: randomDoc(), semAdm: randomDoc() };
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  let estagios: Estagio[] = [];
  let adminId: string;

  const api = () => request(app.getHttpServer());
  const como = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const corpo = <T>(res: request.Response) => (res.body.data ?? res.body) as T;
  const banco = () => bancos[ids.com];
  const estagio = (nome: string) => estagios.find((e) => e.nome === nome)!;
  const login = async (cnpj: string, usuario: string) =>
    corpo<{ accessToken: string }>(
      await api().post('/api/v1/auth/login').send({ cnpj, login: usuario, password: SENHA }).expect(200),
    ).accessToken;
  const novoLead = async (dados: Record<string, unknown>) =>
    corpo<Lead>(
      await api()
        .post('/api/v1/crm/leads')
        .set(como('admin'))
        .send({ tipo: 'pf', ...dados })
        .expect(201),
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
    // com: Administrativo + CRM; sem: Administrativo sem o CRM; outro: outro cliente com CRM;
    // semAdm: só o Jurídico (não contratou o Administrativo).
    const clientes = [
      ['com', 'administrativo', true],
      ['sem', 'administrativo', false],
      ['outro', 'administrativo', true],
      ['semAdm', 'juridico', false],
    ] as const;
    for (const [quem, modulo, comRecurso] of clientes) {
      const id = (
        await central.query(
          `INSERT INTO tenants (nome, cnpj, status) VALUES ($1, $2, 'ativo') RETURNING id`,
          [`E2E CRM ${quem}`, docs[quem]],
        )
      ).rows[0].id as string;
      await central.query(
        `INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES ($1, $2, true)`,
        [id, modulo],
      );
      if (comRecurso)
        await central.query(
          `INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active)
           VALUES ($1, 'administrativo', 'crm', true)`,
          [id],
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
    adminId = (await banco().query(`SELECT id FROM users WHERE login = 'admin'`)).rows[0].id;
    // Operador que só consulta o funil.
    const perfil = (await banco().query(`INSERT INTO profiles (nome) VALUES ('Consulta CRM') RETURNING id`)).rows[0].id;
    await banco().query(
      `INSERT INTO permissions (profile_id, module_code, can_view) VALUES ($1, 'crm-leads', true)`,
      [perfil],
    );
    await banco().query(
      `INSERT INTO users (nome, login, senha_hash, tipo, perfil_id, is_active, is_controller)
       VALUES ('operador', 'operador', $1, 'operador', $2, true, false)`,
      [hash, perfil],
    );

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    tokens.admin = await login(docs.com, 'admin');
    tokens.operador = await login(docs.com, 'operador');
    tokens.semRecurso = await login(docs.sem, 'admin');
    tokens.outro = await login(docs.outro, 'admin');
    tokens.semAdm = await login(docs.semAdm, 'admin');
    estagios = corpo<Estagio[]>(await api().get('/api/v1/crm/estagios').set(como('admin')).expect(200));
  }, 300_000);

  afterAll(async () => {
    if (app) await app.close();
    if (central) {
      await apagarBancosDosClientes(central, bancos, Object.values(ids));
      await central.end();
    }
  });

  it('sem o recurso CRM ligado o cliente não acessa, nem vê no menu', async () => {
    await api().get('/api/v1/crm/leads').set(como('semRecurso')).expect(403);
    const menu = JSON.stringify(corpo(await api().get('/api/v1/me/menu').set(como('semRecurso')).expect(200)));
    expect(menu).not.toContain('crm-leads');
  });

  it('com o recurso ligado, o menu traz o CRM e o funil já tem os oito estágios', async () => {
    const menu = JSON.stringify(corpo(await api().get('/api/v1/me/menu').set(como('admin')).expect(200)));
    expect(menu).toContain('crm-leads');
    expect(menu).toContain('crm-mensagens');
    expect(estagios.map((e) => e.nome)).toEqual([
      'Novo',
      'Em contato',
      'Reunião agendada',
      'Proposta enviada',
      'Negociação',
      'Aguardando retorno',
      'Contratado',
      'Perdido',
    ]);
  });

  it('cliente sem o Administrativo contratado não acessa o CRM', async () => {
    await api().get('/api/v1/crm/leads').set(como('semAdm')).expect(403);
    await api().get('/api/v1/crm/mensagens').set(como('semAdm')).expect(403);
  });

  it('um cliente não vê nem mexe nos leads de outro', async () => {
    const meu = await novoLead({ nome: 'Lead Só do Cliente A' });
    const doOutro = corpo<{ id: number }[]>(await api().get('/api/v1/crm/leads').query({ situacao: 'todos' }).set(como('outro')).expect(200));
    expect(doOutro.map((l) => l.id)).not.toContain(meu.id);
    // O id pode até existir no banco do outro cliente; o lead do cliente A nunca aparece lá.
    const r = await api().get(`/api/v1/crm/leads/${meu.id}`).set(como('outro'));
    if (r.status === 200) expect(corpo<Lead>(r).nome).not.toBe('Lead Só do Cliente A');
    else expect(r.status).toBe(404);
    // Mandar tenantId no corpo é recusado: o cliente vem sempre do token.
    await api().post('/api/v1/crm/leads').set(como('outro')).send({ tipo: 'pf', nome: 'Tentativa', tenantId: ids.com }).expect(400);
    const { rows } = await banco().query(`SELECT 1 FROM crm_leads WHERE nome = 'Tentativa'`);
    expect(rows).toHaveLength(0);
  });

  it('o operador só consulta: não cadastra lead', async () => {
    await api().get('/api/v1/crm/leads').set(como('operador')).expect(200);
    await api().post('/api/v1/crm/leads').set(como('operador')).send({ nome: 'X', tipo: 'pf' }).expect(403);
    const lead = await novoLead({ nome: 'Lead Protegido' });
    await api().put(`/api/v1/crm/leads/${lead.id}/estagio`).set(como('operador')).send({ estagioId: estagio('Em contato').id }).expect(403);
    await api().post(`/api/v1/crm/leads/${lead.id}/perder`).set(como('operador')).send({ motivo: 'Sem interesse' }).expect(403);
    await api().delete(`/api/v1/crm/leads/${lead.id}`).set(como('operador')).expect(403);
    await api().post('/api/v1/crm/estagios').set(como('operador')).send({ nome: 'Novo estágio', cor: '#123456' }).expect(403);
    await api().post('/api/v1/crm/mensagens').set(como('operador')).send({ titulo: 'X', texto: 'Y' }).expect(403);
    await api().delete(`/api/v1/crm/leads/${lead.id}`).set(como('admin')).expect(204);
  });

  it('lead novo entra no primeiro estágio, com quem cadastrou de responsável', async () => {
    const lead = await novoLead({ nome: 'Maria Lead', celular: '(51) 99999-0001', valorEstimado: 5000 });
    expect(lead.estagioId).toBe(estagio('Novo').id);
    expect(lead.responsavelId).toBe(adminId);
    await api()
      .post('/api/v1/crm/leads')
      .set(como('admin'))
      .send({ nome: 'Errado', tipo: 'pf', estagioId: estagio('Contratado').id })
      .expect(400);
    await api().post('/api/v1/crm/leads').set(como('admin')).send({ nome: 'Errado', tipo: 'pf', email: 'x@' }).expect(400);

    const achados = corpo<{ id: number }[]>(
      await api().get('/api/v1/crm/leads').query({ busca: '99999-0001' }).set(como('admin')).expect(200),
    );
    expect(achados.map((l) => l.id)).toEqual([lead.id]);
  });

  it('filtro por responsável traz só os leads daquele usuário', async () => {
    const operadorId = (await banco().query(`SELECT id FROM users WHERE login = 'operador'`)).rows[0].id as string;
    const doOperador = await novoLead({ nome: 'Lead do Operador', responsavelId: operadorId });
    const ids = corpo<{ id: number }[]>(
      await api().get('/api/v1/crm/leads').query({ responsavelId: operadorId }).set(como('admin')).expect(200),
    ).map((l) => l.id);
    expect(ids).toEqual([doOperador.id]);
    await api().get('/api/v1/crm/leads').query({ responsavelId: 'x' }).set(como('admin')).expect(400);
  });

  it('mover, perder (com motivo) e reabrir; tudo vai para o histórico', async () => {
    const lead = await novoLead({ nome: 'João Funil' });
    await api()
      .put(`/api/v1/crm/leads/${lead.id}/estagio`)
      .set(como('admin'))
      .send({ estagioId: estagio('Em contato').id })
      .expect(200);
    // Contratado e Perdido têm ação própria.
    await api()
      .put(`/api/v1/crm/leads/${lead.id}/estagio`)
      .set(como('admin'))
      .send({ estagioId: estagio('Perdido').id })
      .expect(400);
    await api().post(`/api/v1/crm/leads/${lead.id}/perder`).set(como('admin')).send({ motivo: '' }).expect(400);

    const perdido = corpo<Lead>(
      await api()
        .post(`/api/v1/crm/leads/${lead.id}/perder`)
        .set(como('admin'))
        .send({ motivo: 'Achou caro (honorários)', observacao: 'Vai pensar' })
        .expect(201),
    );
    expect(perdido).toMatchObject({ estagioId: estagio('Perdido').id, motivoPerda: 'Achou caro (honorários)' });
    expect(perdido.fechadoEm).not.toBeNull();

    const ind = corpo<{ perdidosNoMes: number }>(await api().get('/api/v1/crm/indicadores').set(como('admin')).expect(200));
    expect(ind.perdidosNoMes).toBe(1);

    const reaberto = corpo<Lead>(
      await api().post(`/api/v1/crm/leads/${lead.id}/reabrir`).set(como('admin')).expect(201),
    );
    expect(reaberto).toMatchObject({ estagioId: estagio('Novo').id, motivoPerda: null, fechadoEm: null });
    expect(reaberto.historico.map((h) => h.texto).join(' | ')).toContain('Marcado como perdido: Achou caro');
    expect(reaberto.historico[0].texto).toContain('reaberto');

    await api()
      .post(`/api/v1/crm/leads/${lead.id}/contatos`)
      .set(como('admin'))
      .send({ tipo: 'ligacao', texto: 'Ligou pedindo proposta' })
      .expect(201);
  });

  it('converter em cliente liga ao cadastro com o mesmo CPF, sem duplicar', async () => {
    const pessoa = (
      await banco().query(
        `INSERT INTO pessoas (tipo, nome, cpf_cnpj) VALUES ('pf', 'Carlos Já Cadastrado', '529.982.247-25') RETURNING id`,
      )
    ).rows[0].id as number;
    const lead = await novoLead({ nome: 'Carlos Lead', cpfCnpj: '52998224725' });
    const r = corpo<{ pessoa: { id: number }; jaExistia: boolean; lead: Lead }>(
      await api().post(`/api/v1/crm/leads/${lead.id}/converter`).set(como('admin')).expect(201),
    );
    expect(r.jaExistia).toBe(true);
    expect(r.pessoa.id).toBe(pessoa);
    expect(r.lead).toMatchObject({ pessoaId: pessoa, estagioId: estagio('Contratado').id });
    await api().post(`/api/v1/crm/leads/${lead.id}/converter`).set(como('admin')).expect(409);
    const { rows } = await banco().query(`SELECT count(*)::int AS n FROM pessoas WHERE nome LIKE 'Carlos%'`);
    expect(rows[0].n).toBe(1);
  });

  it('converter sem cadastro existente cria a pessoa como cliente', async () => {
    const lead = await novoLead({ nome: 'Empresa Nova Ltda', tipo: 'pj', email: 'contato@empresanova.com.br' });
    const r = corpo<{ pessoa: { id: number }; jaExistia: boolean }>(
      await api().post(`/api/v1/crm/leads/${lead.id}/converter`).set(como('admin')).expect(201),
    );
    expect(r.jaExistia).toBe(false);
    const { rows } = await banco().query(`SELECT tipo, tipo_cliente, email FROM pessoas WHERE id = $1`, [r.pessoa.id]);
    expect(rows[0]).toEqual({ tipo: 'pj', tipo_cliente: true, email: 'contato@empresanova.com.br' });
    const ind = corpo<{ contratadosNoMes: number; convertidosNoMes: number }>(
      await api().get('/api/v1/crm/indicadores').set(como('admin')).expect(200),
    );
    expect(ind.contratadosNoMes).toBe(2);
    expect(ind.convertidosNoMes).toBe(2);
  });

  it('envio sem WhatsApp configurado ou sem celular não quebra: diz quem não recebeu', async () => {
    const com = await novoLead({ nome: 'Com Celular', celular: '(51) 98888-7777' });
    const sem = await novoLead({ nome: 'Sem Celular' });
    const r = corpo<{ enviados: unknown[]; falhas: { id: number; motivo: string }[] }>(
      await api()
        .post('/api/v1/crm/enviar')
        .set(como('admin'))
        .send({ canal: 'whatsapp', leadIds: [com.id, sem.id], texto: 'Olá {primeiro_nome}!' })
        .expect(201),
    );
    expect(r.enviados).toHaveLength(0);
    expect(r.falhas.find((f) => f.id === sem.id)?.motivo).toBe('sem celular válido');
    expect(r.falhas.find((f) => f.id === com.id)?.motivo).toContain('Token');
    await api()
      .post('/api/v1/crm/enviar')
      .set(como('operador'))
      .send({ canal: 'whatsapp', leadIds: [com.id], texto: 'x' })
      .expect(403);
  });

  describe('estágios', () => {
    it('estágio com leads não é excluído; o funil não fica sem estágio de perda', async () => {
      await api().delete(`/api/v1/crm/estagios/${estagio('Novo').id}`).set(como('admin')).expect(409);
      const perdido = estagio('Perdido');
      const res = await api()
        .put(`/api/v1/crm/estagios/${perdido.id}`)
        .set(como('admin'))
        .send({ nome: perdido.nome, cor: perdido.cor, ativo: false, fechamento: 'perdido' })
        .expect(400);
      expect(res.body.message).toContain('um de perdido');
    });

    it('cria, reordena e exclui um estágio sem leads', async () => {
      const novo = corpo<Estagio>(
        await api()
          .post('/api/v1/crm/estagios')
          .set(como('admin'))
          .send({ nome: 'Triagem', cor: '#123456', ativo: true, fechamento: null })
          .expect(201),
      );
      const ordem = [novo.id, ...estagios.map((e) => e.id)];
      const lista = corpo<Estagio[]>(
        await api().put('/api/v1/crm/estagios/ordem').set(como('admin')).send({ ids: ordem }).expect(200),
      );
      expect(lista[0].nome).toBe('Triagem');
      await api().delete(`/api/v1/crm/estagios/${novo.id}`).set(como('admin')).expect(204);
    });
  });

  describe('Redes sociais: formulário do site', () => {
    const SITE = 'https://www.escritorioteste.com.br';
    let chave = '';
    const entrada = (corpoEnvio: Record<string, unknown>, origem: string | null = SITE) => {
      const r = api().post('/api/v1/crm/entrada/site');
      if (origem) void r.set('Origin', origem);
      return r.send(corpoEnvio);
    };

    it('só gera chave com o site gravado; quem só consulta leads não mexe', async () => {
      await api().get('/api/v1/crm/redes').set(como('operador')).expect(403);
      await api().post('/api/v1/crm/redes/chave-site').set(como('admin')).expect(400);
      const operadorId = (await banco().query(`SELECT id FROM users WHERE login = 'operador'`)).rows[0].id as string;
      await api()
        .put('/api/v1/crm/redes')
        .set(como('admin'))
        .send({ distribuicao: 'rodizio', responsavelPadraoId: null, rodizio: [adminId, operadorId], siteUrl: 'escritorioteste.com.br' })
        .expect(200);
      const r = corpo<{ chave: string; siteChave: boolean }>(
        await api().post('/api/v1/crm/redes/chave-site').set(como('admin')).expect(201),
      );
      expect(r.siteChave).toBe(true);
      expect(r.chave.startsWith(`${ids.com}.`)).toBe(true);
      chave = r.chave;
      // O banco guarda só o hash.
      const { rows } = await banco().query(`SELECT site_chave_hash FROM crm_config`);
      expect(rows[0].site_chave_hash).not.toContain(chave.split('.')[1]);
    });

    it('recusa chave errada e site não autorizado', async () => {
      await entrada({ chave: `${ids.com}.${'x'.repeat(32)}`, nome: 'A', email: 'a@b.com.br' }).expect(401);
      await entrada({ chave: 'lixo', nome: 'A', email: 'a@b.com.br' }).expect(401);
      await entrada({ chave, nome: 'A', email: 'a@b.com.br' }, 'https://golpe.com.br').expect(403);
      await entrada({ chave, nome: 'Sem contato' }).expect(400);
    });

    it('cria o lead na primeira coluna, em rodízio, com a mensagem cifrada', async () => {
      const r1 = await entrada({ chave, nome: 'Lead do Site 1', email: 'site1@exemplo.com.br', mensagem: 'Preciso de ajuda com rescisão' });
      expect(r1.status).toBe(201);
      await entrada({ chave, nome: 'Lead do Site 2', celular: '(51) 97777-0000' }, null).expect(201);
      const { rows } = await banco().query(
        `SELECT id, origem, responsavel_id, estagio_id, dados_formulario FROM crm_leads WHERE nome LIKE 'Lead do Site %' ORDER BY id`,
      );
      expect(rows).toHaveLength(2);
      expect(rows.every((l: { origem: string }) => l.origem === 'Site')).toBe(true);
      expect(rows.every((l: { estagio_id: number }) => l.estagio_id === estagio('Novo').id)).toBe(true);
      expect(new Set(rows.map((l: { responsavel_id: string }) => l.responsavel_id)).size).toBe(2);
      expect(rows[0].dados_formulario).not.toContain('rescisão');
      const lead = corpo<{ dadosFormulario: string }>(await api().get(`/api/v1/crm/leads/${rows[0].id}`).set(como('admin')).expect(200));
      expect(lead.dadosFormulario).toContain('Preciso de ajuda com rescisão');
      const cfg = corpo<{ siteRecebidos: number }>(await api().get('/api/v1/crm/redes').set(como('admin')).expect(200));
      expect(cfg.siteRecebidos).toBe(2);
    });

    it('o sininho avisa cada responsável só do que é dele', async () => {
      type Lista = { naoLidas: number; itens: { id: number; titulo: string; texto: string; link: string }[] };
      const doAdmin = corpo<Lista>(await api().get('/api/v1/notificacoes').set(como('admin')).expect(200));
      const doOperador = corpo<Lista>(await api().get('/api/v1/notificacoes').set(como('operador')).expect(200));
      // Rodízio entre os dois: um lead para cada.
      expect(doAdmin.naoLidas).toBe(1);
      expect(doOperador.naoLidas).toBe(1);
      expect(doAdmin.itens[0]).toMatchObject({ titulo: 'Novo lead no CRM', link: '/administrativo/crm/leads' });
      expect(doAdmin.itens[0].texto).not.toContain('rescisão'); // só nome e origem
      // Ninguém marca como lido o aviso de outro usuário.
      await api().post(`/api/v1/notificacoes/${doOperador.itens[0].id}/lida`).set(como('admin')).expect(404);
      const lida = corpo<{ naoLidas: number }>(
        await api().post(`/api/v1/notificacoes/${doAdmin.itens[0].id}/lida`).set(como('admin')).expect(201),
      );
      expect(lida.naoLidas).toBe(0);
      await api().post('/api/v1/notificacoes/todas/lidas').set(como('operador')).expect(201);
      expect(corpo<{ naoLidas: number }>(await api().get('/api/v1/notificacoes/nao-lidas').set(como('operador')).expect(200)).naoLidas).toBe(0);
      // O cliente sem o Administrativo também tem o sininho (é comum a todos).
      await api().get('/api/v1/notificacoes').set(como('semAdm')).expect(200);
    });

    it('sem o CRM ligado ou com a chave desativada, o site não cria lead', async () => {
      await central.query(`UPDATE tenant_features SET is_active = false WHERE tenant_id = $1 AND feature_key = 'crm'`, [ids.com]);
      try {
        await entrada({ chave, nome: 'Bloqueado', email: 'b@b.com.br' }).expect(401);
      } finally {
        await central.query(`UPDATE tenant_features SET is_active = true WHERE tenant_id = $1 AND feature_key = 'crm'`, [ids.com]);
      }
      await api().delete('/api/v1/crm/redes/chave-site').set(como('admin')).expect(200);
      await entrada({ chave, nome: 'Bloqueado', email: 'b@b.com.br' }).expect(401);
    });
  });

  it('mensagens padrão: título único', async () => {
    const msg = { titulo: 'Boas-vindas', texto: 'Olá {primeiro_nome}, tudo bem?', assinatura: 'Equipe' };
    await api().post('/api/v1/crm/mensagens').set(como('admin')).send(msg).expect(201);
    await api().post('/api/v1/crm/mensagens').set(como('admin')).send(msg).expect(409);
    await api().post('/api/v1/crm/mensagens').set(como('operador')).send({ ...msg, titulo: 'Outra' }).expect(403);
    const lista = corpo<{ titulo: string }[]>(await api().get('/api/v1/crm/mensagens').set(como('operador')).expect(200));
    expect(lista.map((m) => m.titulo)).toEqual(['Boas-vindas']);
  });
});
