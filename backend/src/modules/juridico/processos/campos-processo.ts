/**
 * Campos do cadastro de processos que o cliente pode renomear ou esconder
 * (tela "Configurar campos"). O rótulo padrão é o usado quando o cliente não mudou nada.
 * Pasta, número e tipo sempre aparecem.
 */
export const CAMPOS_PROCESSO = {
  pasta: 'Pasta',
  numero: 'Nº do processo',
  tipo: 'Tipo de ação',
  grupo: 'Grupo',
  foro: 'Foro',
  acao: 'Ação',
  cidadeOrigem: 'Cidade de origem',
  uf: 'UF',
  advogadoContrario: 'Advogado contrário',
  relator: 'Relator',
  materia: 'Matéria',
  gestor: 'Gestor do processo',
  execucao: 'Execução',
  situacao: 'Situação',
  classificacao: 'Classificação',
  area: 'Área do direito',
  objeto: 'Objeto da ação',
  observacoes: 'Observações',
  dataProtocolo: 'Protocolo',
  dataAjuizamento: 'Ajuizamento',
  dataDistribuicao: 'Distribuição',
  dataContestacao: 'Contestação',
  dataTransitoJulgado: 'Trânsito em julgado',
  dataEncerramento: 'Encerramento',
  opcao: 'Opção',
  nivel: 'Nível',
} as const;

export type CampoProcesso = keyof typeof CAMPOS_PROCESSO;
export const CAMPOS_SEMPRE_VISIVEIS: CampoProcesso[] = [
  'pasta',
  'numero',
  'tipo',
];

/**
 * Tipo de tabelas_itens esperado em cada lista do processo. O serviço confere, para a
 * tela não gravar (por engano ou de propósito) um item de outra tabela.
 */
export const TABELAS_DO_PROCESSO = {
  grupoId: 'grupos-clientes',
  acaoId: 'tipos-acao',
  relatorId: 'relatores',
  materiaId: 'materias',
  execucaoId: 'tipos-execucao',
  situacaoId: 'situacoes-processo',
  classificacaoId: 'class-processos',
  areaId: 'areas',
} as const;
