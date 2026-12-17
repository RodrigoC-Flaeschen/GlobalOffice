/**
 * Prepara os clientes de teste ANTES dos testes de navegador.
 *
 * A homologação nasce vazia, só com a Qualidata (cliente master). Este passo cria,
 * pela própria API e do jeito que a Qualidata faria na tela de Clientes, os clientes
 * de demonstração descritos em tests/dados-teste.ts. Cada um ganha o próprio banco de
 * dados, como em produção. Pode rodar quantas vezes quiser: o que já existe é mantido.
 */
import { APIRequestContext, FullConfig, request } from '@playwright/test';
import { CLIENTES, ClienteDemo, SENHA } from './tests/dados-teste';
import { RECAPTCHA_TOKEN_TESTE } from './tests/helpers';

const SENHA_INICIAL = '123456';
const soDigitos = (s: string) => s.replace(/\D/g, '');

/** Tira o "envelope" das respostas da API ({ success, data }) e devolve a lista. */
function lista<T>(body: unknown): T[] {
  let atual: unknown = body;
  for (let i = 0; i < 3 && atual && !Array.isArray(atual); i++) {
    atual = (atual as { data?: unknown; items?: unknown }).data ?? (atual as { items?: unknown }).items;
  }
  return Array.isArray(atual) ? (atual as T[]) : [];
}

const dados = <T>(body: { data?: T } & T): T => (body?.data ?? body) as T;

async function chamar(api: APIRequestContext, metodo: 'get' | 'post' | 'patch' | 'put', url: string, token: string, data?: unknown) {
  const res = await api[metodo](url, { headers: { Authorization: `Bearer ${token}` }, data });
  if (!res.ok()) throw new Error(`${metodo.toUpperCase()} ${url} falhou (${res.status()}): ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}

/** Entra na API. Devolve o token, ou null se a senha não servir. */
async function entrar(api: APIRequestContext, cnpj: string, login: string, senha: string) {
  const res = await api.post('/api/v1/auth/login', {
    data: { cnpj: soDigitos(cnpj), login, password: senha, recaptchaToken: RECAPTCHA_TOKEN_TESTE },
  });
  if (res.status() === 401) return null;
  if (!res.ok()) throw new Error(`login de ${login} (${cnpj}) falhou (${res.status()}): ${await res.text()}`);
  return dados<{ accessToken: string }>(await res.json()).accessToken;
}

/** Entra como gerente; no primeiro acesso troca a senha inicial 123456 pela senha de teste. */
async function entrarComoGerente(api: APIRequestContext, cnpj: string) {
  const token = await entrar(api, cnpj, 'gerente', SENHA);
  if (token) return token;
  const provisorio = await entrar(api, cnpj, 'gerente', SENHA_INICIAL);
  if (!provisorio) throw new Error(`gerente do CNPJ ${cnpj} não entra nem com a senha inicial`);
  const nova = await chamar(api, 'post', '/api/v1/auth/trocar-senha', provisorio, {
    senhaAtual: SENHA_INICIAL,
    novaSenha: SENHA,
  });
  return dados<{ accessToken: string }>(nova).accessToken;
}

async function criarCliente(api: APIRequestContext, master: string, c: ClienteDemo) {
  const existentes = lista<{ id: string; cnpj: string; status: string }>(
    await chamar(api, 'get', '/api/v1/tenants?limit=100', master),
  );
  let cliente = existentes.find((t) => soDigitos(t.cnpj) === soDigitos(c.cnpj));
  if (!cliente) {
    cliente = dados(
      await chamar(api, 'post', '/api/v1/tenants', master, {
        nome: c.nome,
        cnpj: c.cnpj,
        status: 'ativo',
        maxUsuarios: 50,
        modules: c.modulos.map((code) => ({ code })),
      }),
    ) as { id: string; cnpj: string; status: string };
    console.log(`  cliente criado: ${c.nome}`);
  }
  return cliente;
}

async function garantirReceitas(api: APIRequestContext, token: string) {
  const atuais = lista(await chamar(api, 'get', '/api/v1/financeiro/receitas', token));
  if (atuais.length > 0) return;
  for (let n = 1; n <= 3; n++) {
    await chamar(api, 'post', '/api/v1/financeiro/receitas', token, {
      data: new Date(Date.now() - n * 7 * 86_400_000).toISOString().slice(0, 10),
      numeroDocumento: `REC-${n}`,
      totalLiquido: 1000 + n * 250,
      status: 'aberto',
      observacoes: 'Receita de exemplo (homologação)',
    });
  }
}

/** Operador do Demo Completo: perfil que só consulta Pessoas, Receitas e Despesas. */
async function garantirOperador(api: APIRequestContext, gerente: string) {
  const usuarios = lista<{ login: string }>(await chamar(api, 'get', '/api/v1/users?limit=100', gerente));
  if (usuarios.some((u) => u.login === 'operador')) return;

  const nomePerfil = 'Operador Financeiro (demo)';
  let perfil = lista<{ id: number; nome: string }>(await chamar(api, 'get', '/api/v1/profiles', gerente)).find(
    (p) => p.nome === nomePerfil,
  );
  if (!perfil) {
    perfil = dados(
      await chamar(api, 'post', '/api/v1/profiles', gerente, {
        nome: nomePerfil,
        descricao: 'Perfil de teste: consulta Pessoas, Receitas e Despesas',
      }),
    ) as { id: number; nome: string };
  }
  const liberado = (moduleCode: string, canCreate = false) => ({
    moduleCode, canView: true, canCreate, canEdit: false, canDelete: false,
  });
  await chamar(api, 'put', `/api/v1/profiles/${perfil.id}/permissions`, gerente, {
    permissions: [
      liberado('pessoas'),
      liberado('consulta-pessoas'),
      liberado('receitas-consulta'),
      liberado('receitas-lancamento', true),
      liberado('despesas-consulta'),
    ],
  });
  await chamar(api, 'post', '/api/v1/users', gerente, {
    nome: 'Operador Demo Completo',
    login: 'operador',
    senha: SENHA,
    tipo: 'operador',
    perfilId: perfil.id,
  });
}

export default async function prepararClientes(config: FullConfig) {
  const baseURL = config.projects[0]?.use?.baseURL ?? 'http://localhost:8080';
  const api = await request.newContext({ baseURL });
  try {
    console.log('Preparando os clientes de teste...');
    const master = await entrar(api, CLIENTES.master.cnpj, CLIENTES.master.login, SENHA);
    if (!master) throw new Error('não consegui entrar com o usuário master da homologação');

    for (const chave of ['completo', 'financeiro', 'juridico', 'suspenso'] as const) {
      const c: ClienteDemo = CLIENTES[chave];
      const cliente = await criarCliente(api, master, c);
      // O gerente precisa ter a senha de teste antes de o cliente ser suspenso.
      if (cliente.status !== 'ativo') continue;
      // Módulos exclusivos liberados por cliente: Cobranças/Execuções (Jurídico) e
      // Gestão de Cobrança (Financeiro).
      const features = [
        ...(c.modulos.includes('juridico') ? [{ moduleCode: 'juridico', featureKey: 'cobrancas', isActive: true }] : []),
        ...(c.modulos.includes('financeiro') ? [{ moduleCode: 'financeiro', featureKey: 'gestao-cobranca', isActive: true }] : []),
      ];
      if (features.length) {
        await chamar(api, 'put', `/api/v1/tenants/${cliente.id}/features`, master, { features });
      }
      const gerente = await entrarComoGerente(api, c.cnpj);
      if (c.receitasDeExemplo) await garantirReceitas(api, gerente);
      if (chave === 'completo') await garantirOperador(api, gerente);
      if (chave === 'suspenso') {
        await chamar(api, 'patch', `/api/v1/tenants/${cliente.id}`, master, { status: 'suspenso' });
      }
    }
    console.log('Clientes de teste prontos.');
  } finally {
    await api.dispose();
  }
}
