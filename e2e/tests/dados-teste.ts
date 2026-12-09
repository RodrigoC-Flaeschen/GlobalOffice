/**
 * Clientes e usuários de teste criados por backend/scripts/homologacao/seed-homologacao.sql.
 * Se mudar o seed, atualize aqui.
 */
export const SENHA = 'Teste@123';

export const CLIENTES = {
  master: {
    nome: 'Qualidata Informática',
    cnpj: '26.481.887/0001-70',
    login: 'homologacao',
    modulosVisiveis: ['Cadastros', 'Tabelas'],
    modulosOcultos: ['Financeiro', 'Administrativo', 'Jurídico'],
  },
  completo: {
    nome: 'Escritório Demo Completo',
    cnpj: '11.222.333/0001-81',
    login: 'gerente',
    modulosVisiveis: ['Cadastros', 'Administrativo', 'Financeiro', 'Jurídico'],
    modulosOcultos: [],
  },
  operador: {
    nome: 'Escritório Demo Completo (operador)',
    cnpj: '11.222.333/0001-81',
    login: 'operador',
    // Perfil "Operador Financeiro (demo)": só Pessoas, Receitas e Despesas
    modulosVisiveis: ['Cadastros', 'Financeiro'],
    modulosOcultos: ['Administrativo', 'Jurídico'],
  },
  financeiro: {
    nome: 'Empresa Demo Financeiro',
    cnpj: '22.333.444/0001-90',
    login: 'gerente',
    modulosVisiveis: ['Cadastros', 'Financeiro'],
    modulosOcultos: ['Administrativo', 'Jurídico'],
  },
  juridico: {
    nome: 'Advocacia Demo Jurídico',
    cnpj: '33.444.555/0001-09',
    login: 'gerente',
    modulosVisiveis: ['Cadastros', 'Administrativo', 'Jurídico'],
    modulosOcultos: ['Financeiro'],
  },
  suspenso: {
    nome: 'Cliente Demo Suspenso',
    cnpj: '44.555.666/0001-27',
    login: 'gerente',
    modulosVisiveis: [],
    modulosOcultos: [],
  },
} as const;

export type ChaveCliente = keyof typeof CLIENTES;
