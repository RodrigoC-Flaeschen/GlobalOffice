/**
 * Clientes e usuários de teste.
 *
 * A homologação nasce só com a Qualidata (backend/scripts/homologacao/seed-homologacao.sql).
 * Os demais clientes são criados pela API antes dos testes (preparar-clientes.ts), com os
 * módulos abaixo. Cada cliente novo tem o gerente com senha inicial 123456, que o preparo
 * troca pela senha de teste.
 */
export const SENHA = 'Teste@123';

export interface ClienteDemo {
  nome: string;
  cnpj: string;
  login: string;
  /** Módulos contratados (só para os clientes criados pelo preparo). */
  modulos: readonly string[];
  /** Cria algumas receitas para o teste de isolamento entre clientes. */
  receitasDeExemplo?: boolean;
  modulosVisiveis: readonly string[];
  modulosOcultos: readonly string[];
}

export const CLIENTES = {
  master: {
    nome: 'Qualidata Informática',
    cnpj: '26.481.887/0001-70',
    login: 'homologacao',
    modulos: [],
    modulosVisiveis: ['Cadastros', 'Tabelas'],
    modulosOcultos: ['Financeiro', 'Administrativo', 'Jurídico'],
  },
  completo: {
    nome: 'Escritório Demo Completo',
    cnpj: '11.222.333/0001-81',
    login: 'gerente',
    modulos: ['cadastros', 'tabelas', 'administrativo', 'financeiro', 'juridico'],
    receitasDeExemplo: true,
    modulosVisiveis: ['Cadastros', 'Administrativo', 'Financeiro', 'Jurídico'],
    modulosOcultos: [],
  },
  operador: {
    nome: 'Escritório Demo Completo (operador)',
    cnpj: '11.222.333/0001-81',
    login: 'operador',
    modulos: [],
    // Perfil "Operador Financeiro (demo)": só Pessoas, Receitas e Despesas
    modulosVisiveis: ['Cadastros', 'Financeiro'],
    modulosOcultos: ['Administrativo', 'Jurídico'],
  },
  financeiro: {
    nome: 'Empresa Demo Financeiro',
    cnpj: '22.333.444/0001-90',
    login: 'gerente',
    modulos: ['cadastros', 'tabelas', 'financeiro'],
    receitasDeExemplo: true,
    modulosVisiveis: ['Cadastros', 'Financeiro'],
    modulosOcultos: ['Administrativo', 'Jurídico'],
  },
  juridico: {
    nome: 'Advocacia Demo Jurídico',
    cnpj: '33.444.555/0001-09',
    login: 'gerente',
    modulos: ['cadastros', 'tabelas', 'administrativo', 'juridico'],
    modulosVisiveis: ['Cadastros', 'Administrativo', 'Jurídico'],
    modulosOcultos: ['Financeiro'],
  },
  suspenso: {
    nome: 'Cliente Demo Suspenso',
    cnpj: '44.555.666/0001-27',
    login: 'gerente',
    modulos: ['cadastros', 'financeiro'],
    modulosVisiveis: [],
    modulosOcultos: [],
  },
} as const satisfies Record<string, ClienteDemo>;

export type ChaveCliente = keyof typeof CLIENTES;
