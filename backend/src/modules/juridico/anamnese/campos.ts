/*
 * Campos da Anamnese Jurídica (Jurídico › IA), aba por aba, como na tela antiga.
 * É a única definição: a API confere os dados por ela, a tela se monta a partir dela
 * (GET juridico/anamnese/campos) e o texto enviado à IA usa os mesmos rótulos.
 * Funções puras, cobertas por campos.spec.ts.
 */
export type TipoCampo = 'texto' | 'longo' | 'opcao' | 'data';

export interface CampoAnamnese {
  chave: string;
  rotulo: string;
  tipo: TipoCampo;
  opcoes?: readonly string[];
  obrigatorio?: boolean;
  /** Bloco (subtítulo) dentro da aba. */
  bloco?: string;
}

export interface AbaAnamnese {
  chave: string;
  rotulo: string;
  campos: CampoAnamnese[];
}

const SIM_NAO = ['Sim', 'Não'] as const;
const t = (chave: string, rotulo: string, bloco?: string): CampoAnamnese => ({
  chave,
  rotulo,
  tipo: 'texto',
  bloco,
});
const l = (chave: string, rotulo: string, bloco?: string): CampoAnamnese => ({
  chave,
  rotulo,
  tipo: 'longo',
  bloco,
});
const d = (chave: string, rotulo: string, bloco?: string): CampoAnamnese => ({
  chave,
  rotulo,
  tipo: 'data',
  bloco,
});
const o = (
  chave: string,
  rotulo: string,
  opcoes: readonly string[],
  extra: Partial<CampoAnamnese> = {},
): CampoAnamnese => ({ chave, rotulo, tipo: 'opcao', opcoes, ...extra });

export const RESULTADOS_IA = [
  'Estratégia processual',
  'Petição inicial',
  'Contestação',
  'Réplica',
  'Apelação',
  'Agravo',
  'Recurso especial',
  'Recurso extraordinário',
  'Embargos de declaração',
  'Mandado de segurança',
  'Habeas corpus',
  'Impugnação ao cumprimento de sentença',
  'Exceção de pré-executividade',
  'Parecer jurídico',
  'Resumo executivo do caso',
  'Linha defensiva',
  'Linha acusatória',
  'Quesitos para perícia',
  'Roteiro de audiência',
  'Sustentação oral',
  'Minuta de acordo',
  'Cálculo de riscos',
  'Análise probatória',
  'Relatório do caso',
] as const;

export const ABAS_ANAMNESE: AbaAnamnese[] = [
  {
    chave: 'gerais',
    rotulo: 'Dados gerais',
    campos: [
      o(
        'posicao',
        'Posição processual',
        ['Polo ativo', 'Polo passivo', 'Terceiro interessado'],
        { obrigatorio: true },
      ),
      o(
        'area',
        'Área do direito',
        [
          'Civil',
          'Consumidor',
          'Trabalho',
          'Família',
          'Imobiliário',
          'Empresarial',
          'Tributário',
          'Previdenciário',
          'Administrativo',
          'Penal',
          'Constitucional',
          'Ambiental',
          'Digital',
          'Internacional',
          'Outro',
        ],
        { obrigatorio: true },
      ),
      o(
        'tipoAcao',
        'Tipo de ação ou peça',
        [
          'Ação de cobrança',
          'Ação de indenização',
          'Ação declaratória',
          'Obrigação de fazer ou não fazer',
          'Ação de alimentos',
          'Partilha de bens',
          'Execução de título',
          'Mandado de segurança',
          'Habeas corpus',
          'Reclamação trabalhista',
          'Ação previdenciária',
          'Usucapião',
          'Ação rescisória',
          'Contestação',
          'Apelação',
          'Agravo',
          'Recurso especial',
          'Recurso extraordinário',
          'Outra',
        ],
        { obrigatorio: true },
      ),
      o('fase', 'Fase processual', [
        'Pré-processual',
        'Petição inicial',
        'Citação',
        'Contestação',
        'Réplica',
        'Saneamento',
        'Instrução',
        'Alegações finais',
        'Sentença',
        'Recurso',
        'Cumprimento de sentença',
        'Execução',
        'Acordo',
        'Trânsito em julgado',
        'Arquivado',
      ]),
      t('rito', 'Rito ou procedimento'),
      o('instancia', 'Instância', [
        '1ª instância',
        '2ª instância',
        'STJ',
        'STF',
        'TST',
        'TRF',
        'TRT',
        'Juizado especial',
      ]),
      t('numeroProcesso', 'Número do processo'),
      t('vara', 'Vara, juízo ou tribunal'),
      t('comarca', 'Comarca / UF'),
      d('dataFato', 'Data do fato gerador', 'Prazos e urgência'),
      t('prescricao', 'Prazo de prescrição ou decadência', 'Prazos e urgência'),
      d('dataLimite', 'Data limite para ingresso', 'Prazos e urgência'),
      o(
        'urgencia',
        'Grau de urgência',
        ['Sem urgência', 'Baixa', 'Média', 'Alta', 'Liminar urgente'],
        { bloco: 'Prazos e urgência' },
      ),
      o('riscoImediato', 'Risco imediato', SIM_NAO, {
        bloco: 'Prazos e urgência',
      }),
      o('tutelaUrgencia', 'Tutela de urgência', SIM_NAO, {
        bloco: 'Prazos e urgência',
      }),
      o('gratuidade', 'Gratuidade de justiça', SIM_NAO, {
        bloco: 'Prazos e urgência',
      }),
      t('valorCausa', 'Valor da causa', 'Dados financeiros'),
      t('valorPrejuizo', 'Valor estimado do prejuízo', 'Dados financeiros'),
      t('valorAcordo', 'Valor pretendido em acordo', 'Dados financeiros'),
      o(
        'honorarios',
        'Tipo de honorários',
        ['Fixo', 'Percentual de êxito', 'Híbrido', 'Pro bono'],
        { bloco: 'Dados financeiros' },
      ),
    ],
  },
  {
    chave: 'partes',
    rotulo: 'Partes',
    campos: [
      o('legitimidade', 'Legitimidade do cliente', ['Ativa', 'Passiva']),
      l('qualificacaoCliente', 'Qualificação do cliente'),
      l('qualificacaoContraria', 'Qualificação da parte contrária'),
      l('testemunhas', 'Testemunhas'),
      l('peritos', 'Peritos e assistentes técnicos'),
      l('autoridades', 'Magistrado, delegado ou Ministério Público'),
      l('litisconsortes', 'Litisconsortes e terceiros'),
      t('advogado', 'Advogado responsável / OAB'),
      l('relacaoPartes', 'Relação entre as partes'),
      l('vulnerabilidade', 'Vulnerabilidade e informações sensíveis (LGPD)'),
      l('outrasPartes', 'Outras partes'),
    ],
  },
  {
    chave: 'fatos',
    rotulo: 'Fatos',
    campos: [
      l('resumoCronologico', 'Resumo cronológico'),
      l('narrativa', 'Narrativa livre (versão do cliente)'),
      l('incontroversos', 'Fatos incontroversos'),
      l('controvertidos', 'Fatos controvertidos'),
      l('detalhamento', 'Detalhamento'),
      t('natureza', 'Natureza da ação'),
      t('competencia', 'Competência'),
      l('historicoDecisoes', 'Histórico de decisões e tentativas de acordo'),
      l('correlatos', 'Processos correlatos'),
    ],
  },
  {
    chave: 'estrategia',
    rotulo: 'Estratégia',
    campos: [
      l('objetivoPrincipal', 'Objetivo principal'),
      l('objetivosSecundarios', 'Objetivos secundários'),
      l('resultadoMinimo', 'Resultado mínimo aceitável'),
      l('objetivoLegal', 'Objetivo legal'),
      o('estrategia', 'Estratégia desejada', [
        'Conservadora',
        'Agressiva',
        'Técnica',
        'Conciliatória',
        'Protelatória',
        'Econômica',
        'Máxima chance de êxito',
      ]),
      o('probabilidade', 'Probabilidade de êxito', [
        'Até 20%',
        'De 21% a 40%',
        'De 41% a 60%',
        'De 61% a 80%',
        'Acima de 80%',
      ]),
      l('riscos', 'Riscos e pontos fracos'),
      l('tesesPerigosas', 'Teses perigosas'),
      l('fragilidadesContraria', 'Fragilidades da parte contrária'),
      l('tesesAnteriores', 'Teses usadas antes'),
      l('riscoReputacional', 'Risco reputacional'),
      l('jurisprudenciaFavoravel', 'Jurisprudência favorável'),
      l('jurisprudenciaContraria', 'Jurisprudência contrária'),
      l('fundamentosFaticos', 'Fundamentos fáticos'),
      l('fundamentosJuridicos', 'Fundamentos jurídicos'),
      l('causaPedir', 'Causa de pedir'),
      l('pedidos', 'Pedidos'),
    ],
  },
  {
    chave: 'provas',
    rotulo: 'Provas',
    campos: [
      l('provasDocumentais', 'Provas documentais'),
      l('provasTestemunhais', 'Provas testemunhais'),
      l('provasPericiais', 'Provas periciais e laudos'),
      l('provasDigitais', 'Provas digitais, áudio e vídeo'),
      l('provasFaltantes', 'Provas faltantes ou a produzir'),
      l('provasFrageis', 'Provas frágeis, suspeitas ou ilícitas'),
      l('outrasProvas', 'Outras provas'),
    ],
  },
  {
    chave: 'consulta',
    rotulo: 'Consulta IA',
    campos: [
      o('resultadoDesejado', 'Resultado desejado', RESULTADOS_IA),
      o('tom', 'Tom e estilo', [
        'Técnico-formal',
        'Assertivo',
        'Conciliatório',
        'Defensivo',
        'Urgente',
      ]),
      l('instrucao', 'Instrução adicional para a IA'),
      l('complemento', 'Complemento da peça'),
    ],
  },
];

export const CAMPOS_ANAMNESE = new Map(
  ABAS_ANAMNESE.flatMap((a) => a.campos.map((c) => [c.chave, c] as const)),
);

/** Tamanho máximo de cada campo (texto curto / texto longo). */
export const LIMITE = { texto: 200, longo: 10000 } as const;

export type DadosAnamnese = Record<string, string>;

/**
 * Confere os dados da anamnese: só campos conhecidos, texto dentro do limite, opção da
 * lista, data AAAA-MM-DD e os obrigatórios preenchidos. Devolve os dados limpos (sem
 * espaços nas pontas e sem campos vazios) e a lista de erros.
 */
export function conferirDados(dados: Record<string, unknown>): {
  dados: DadosAnamnese;
  erros: string[];
} {
  const erros: string[] = [];
  const limpos: DadosAnamnese = {};
  for (const [chave, bruto] of Object.entries(dados ?? {})) {
    const campo = CAMPOS_ANAMNESE.get(chave);
    if (!campo) {
      erros.push(`Campo desconhecido: ${chave}.`);
      continue;
    }
    if (bruto === null || bruto === undefined) continue;
    if (typeof bruto !== 'string') {
      erros.push(`${campo.rotulo}: valor inválido.`);
      continue;
    }
    const v = bruto.trim();
    if (!v) continue;
    const limite = campo.tipo === 'longo' ? LIMITE.longo : LIMITE.texto;
    if (v.length > limite)
      erros.push(`${campo.rotulo}: até ${limite} caracteres.`);
    else if (campo.tipo === 'opcao' && !campo.opcoes!.includes(v))
      erros.push(`${campo.rotulo}: opção inválida.`);
    else if (campo.tipo === 'data' && !/^\d{4}-\d{2}-\d{2}$/.test(v))
      erros.push(`${campo.rotulo}: data inválida.`);
    else limpos[chave] = v;
  }
  for (const c of CAMPOS_ANAMNESE.values())
    if (
      c.obrigatorio &&
      !limpos[c.chave] &&
      !erros.some((e) => e.startsWith(`${c.rotulo}:`))
    )
      erros.push(`Informe: ${c.rotulo}.`);
  return { dados: limpos, erros };
}

const dataBr = (iso: string) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/**
 * Texto do caso para a IA: cada aba vira uma seção com "Rótulo: valor", só com os campos
 * preenchidos. A aba Consulta IA fica de fora: ela vira o pedido (ver pedidoParaIa).
 */
export function textoDoCaso(
  dados: DadosAnamnese,
  cliente?: string | null,
): string {
  const secoes: string[] = [];
  for (const aba of ABAS_ANAMNESE) {
    if (aba.chave === 'consulta') continue;
    const linhas = aba.campos
      .filter((c) => dados[c.chave])
      .map(
        (c) =>
          `- ${c.rotulo}: ${c.tipo === 'data' ? dataBr(dados[c.chave]) : dados[c.chave]}`,
      );
    if (aba.chave === 'partes' && cliente)
      linhas.unshift(`- Cliente: ${cliente}`);
    if (linhas.length) secoes.push(`## ${aba.rotulo}\n${linhas.join('\n')}`);
  }
  return secoes.join('\n\n');
}

/** Botões de ação rápida da aba Consulta IA: cada um vira um pedido pronto. */
export const ACOES_RAPIDAS = {
  estrategia:
    'Monte a estratégia processual do caso, com os passos recomendados.',
  riscos:
    'Faça a análise de risco do caso: chances, pontos fracos e o que pode dar errado.',
  fragilidades:
    'Identifique as fragilidades do nosso caso e da parte contrária.',
  precedentes:
    'Indique linhas de precedentes e teses dos tribunais aplicáveis ao caso.',
  quesitos: 'Elabore quesitos para a perícia.',
  peca: 'Redija a peça processual indicada em "Resultado desejado" (ou a mais adequada ao caso).',
} as const;
export type AcaoRapida = keyof typeof ACOES_RAPIDAS;

export const SISTEMA_ANAMNESE = [
  'Você é um assistente jurídico de um escritório de advocacia no Brasil.',
  'Responda em português do Brasil, com base na legislação brasileira, em texto corrido e organizado por títulos.',
  'Use só os dados do caso informados; quando faltar informação importante, diga o que falta.',
  'Não invente leis, súmulas, julgados ou números de processo. Ao citar jurisprudência, avise que ela precisa ser conferida pelo advogado.',
  'O resultado é um rascunho para o advogado revisar.',
].join(' ');

/** Texto enviado à IA: o caso (textoDoCaso) e o pedido montado pela aba Consulta IA. */
export function pedidoParaIa(
  dados: DadosAnamnese,
  cliente: string | null,
  acao?: AcaoRapida,
): string {
  const pedido: string[] = [];
  if (acao) pedido.push(ACOES_RAPIDAS[acao]);
  if (dados.resultadoDesejado)
    pedido.push(`Resultado desejado: ${dados.resultadoDesejado}.`);
  if (dados.tom) pedido.push(`Tom e estilo: ${dados.tom}.`);
  if (dados.instrucao) pedido.push(`Instrução adicional: ${dados.instrucao}`);
  if (dados.complemento)
    pedido.push(`Complemento da peça: ${dados.complemento}`);
  if (!pedido.length) pedido.push(ACOES_RAPIDAS.estrategia);
  return `# Dados do caso\n\n${textoDoCaso(dados, cliente)}\n\n# Pedido\n\n${pedido.join('\n')}`;
}
