import * as XLSX from 'xlsx';

export interface ContatoImportado {
  tipoContato: string | null;
  nome: string | null;
  cpf: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  cep: string | null;
  endereco: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  observacoes: string | null;
}

export interface UnidadeImportada {
  identificacao: string;
  tipo: string | null;
  contatos: ContatoImportado[];
}

export interface ResultadoImportacaoUnidades {
  formatoDetectado:
    | 'condominio21'
    | 'tabela-responsaveis'
    | 'tabela-nomeada'
    | 'lista-simples'
    | 'desconhecido';
  unidades: UnidadeImportada[];
  avisos: string[];
}

type Celula = string | number | null;
type Linha = Celula[];

/*
 * Três modelos de planilha de unidades (imóvel + pessoa que ocupa) são
 * suportados:
 *
 * "condominio21" — relatório "UNIDADES POR PROPRIETÁRIO/LOCATÁRIO" exportado
 * do sistema Condomínio21. Cada unidade é um bloco de linhas no formato
 * "Rótulo: valor" (rótulo e valor sempre em células adjacentes, mas a coluna
 * onde o bloco começa varia de exportação para exportação — por isso o
 * parser não fixa índice de coluna, ele varre a linha inteira procurando os
 * rótulos conhecidos). Uma unidade pode ter mais de um contato (Proprietário
 * e Locatário).
 *
 * "tabela-responsaveis" — planilha tabular simples, uma linha por unidade,
 * cabeçalho com "Unidade", "Tipo" e "RG" nomeados (as colunas "Nome" e
 * "CPF/CNPJ" não têm cabeçalho próprio no arquivo original — ficam nas
 * colunas logo antes de "Tipo" e "RG", respectivamente).
 *
 * "lista-simples" — planilha só com a coluna "Unidade" preenchida, sem
 * nenhum dado do ocupante (usada quando o cliente só quer cadastrar os
 * códigos das unidades e preencher o contato depois, manualmente).
 */

function str(v: Celula | undefined): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function norm(s: string): string {
  return s
    .trim()
    .replace(/:$/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function limparEmails(raw: string): string | null {
  const partes = raw
    .split(/[;,]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (partes.length === 0) return null;
  return partes.join('; ').slice(0, 150);
}

function extractPares(row: Linha): Map<string, Celula> {
  const map = new Map<string, Celula>();
  for (let idx = 0; idx < row.length; idx++) {
    const cell = row[idx];
    if (typeof cell !== 'string') continue;
    const trimmed = cell.trim();
    if (!trimmed.endsWith(':')) continue;
    map.set(norm(trimmed), row[idx + 1] ?? null);
  }
  return map;
}

const TIPO_CONTATO_LABELS: Record<string, string> = {
  proprietario: 'Proprietário',
  locatario: 'Locatário',
  responsavel: 'Responsável',
};

function parseCondominio21(rows: Linha[]): ResultadoImportacaoUnidades | null {
  const unidades: UnidadeImportada[] = [];
  let atual: UnidadeImportada | null = null;
  let contatoAtual: ContatoImportado | null = null;

  const finalizarUnidade = () => {
    if (atual) unidades.push(atual);
    atual = null;
    contatoAtual = null;
  };

  for (const row of rows) {
    const primeira = row[0];
    if (
      typeof primeira === 'string' &&
      /condom.?nio21 corporate/i.test(primeira)
    )
      break;
    const pares = extractPares(row);

    if (
      pares.has('tipo') &&
      typeof primeira === 'string' &&
      primeira.trim() &&
      !primeira.trim().endsWith(':')
    ) {
      finalizarUnidade();
      atual = {
        identificacao: primeira.trim(),
        tipo: str(pares.get('tipo')),
        contatos: [],
      };
      continue;
    }

    if (!atual) continue;

    const tipoContatoKey = ['proprietario', 'locatario', 'responsavel'].find(
      (k) => pares.has(k),
    );
    if (tipoContatoKey) {
      contatoAtual = {
        tipoContato: TIPO_CONTATO_LABELS[tipoContatoKey],
        nome: str(pares.get(tipoContatoKey)),
        cpf: str(pares.get('cpf/cnpj')),
        email: null,
        telefone: null,
        celular: null,
        cep: null,
        endereco: null,
        complemento: null,
        bairro: null,
        cidade: null,
        uf: null,
        observacoes: null,
      };
      atual.contatos.push(contatoAtual);
      continue;
    }

    if (!contatoAtual) continue;

    if (pares.has('endereco'))
      contatoAtual.endereco = str(pares.get('endereco'));
    if (pares.has('complemento'))
      contatoAtual.complemento = str(pares.get('complemento'));
    if (pares.has('bairro')) contatoAtual.bairro = str(pares.get('bairro'));
    if (pares.has('cidade')) contatoAtual.cidade = str(pares.get('cidade'));
    if (pares.has('uf')) contatoAtual.uf = str(pares.get('uf'));
    if (pares.has('cep')) contatoAtual.cep = str(pares.get('cep'));
    if (pares.has('telefone') && str(pares.get('telefone')))
      contatoAtual.telefone = str(pares.get('telefone'));
    if (pares.has('cel') && str(pares.get('cel')))
      contatoAtual.celular = str(pares.get('cel'));
    if (
      pares.has('whatsapp') &&
      str(pares.get('whatsapp')) &&
      !contatoAtual.celular
    ) {
      contatoAtual.celular = str(pares.get('whatsapp'));
    }
    if (pares.has('e-mail') && str(pares.get('e-mail'))) {
      contatoAtual.email = limparEmails(String(pares.get('e-mail')));
    }
    if (
      pares.has('e-mails adicionais') &&
      str(pares.get('e-mails adicionais'))
    ) {
      const extra = `E-mails adicionais: ${str(pares.get('e-mails adicionais'))}`;
      contatoAtual.observacoes = contatoAtual.observacoes
        ? `${contatoAtual.observacoes} | ${extra}`
        : extra;
    }
    if (pares.has('observacoes') && str(pares.get('observacoes'))) {
      const obs = str(pares.get('observacoes'))!;
      contatoAtual.observacoes = contatoAtual.observacoes
        ? `${contatoAtual.observacoes} | ${obs}`
        : obs;
    }
  }
  finalizarUnidade();

  if (unidades.length === 0) return null;
  return { formatoDetectado: 'condominio21', unidades, avisos: [] };
}

function parseTabelaResponsaveis(
  rows: Linha[],
): ResultadoImportacaoUnidades | null {
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] ?? [];
    if (
      typeof r[0] === 'string' &&
      r[0].trim() === 'Unidade' &&
      r.some((c) => typeof c === 'string' && c.trim() === 'Tipo') &&
      r.some((c) => typeof c === 'string' && c.trim() === 'RG')
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return null;

  const header = rows[headerIdx];
  const idxTipo = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'Tipo',
  );
  const idxRG = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'RG',
  );
  const idxEmail = header.findIndex(
    (c) => typeof c === 'string' && norm(c) === 'e-mail',
  );
  const idxTel1 = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'Telefone 1',
  );
  const idxLogradouro = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'Logradouro',
  );
  const idxComplemento = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'Complemento',
  );
  const idxBairro = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'Bairro',
  );
  const idxCidade = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'Cidade',
  );
  const idxCEP = header.findIndex(
    (c) => typeof c === 'string' && c.trim() === 'CEP',
  );
  const idxNome = idxTipo - 1;
  const idxDocumento = idxRG - 1;

  const unidades: UnidadeImportada[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const codigo = str(row[0]);
    if (!codigo) continue;
    const email = str(row[idxEmail]);
    unidades.push({
      identificacao: codigo,
      tipo: null,
      contatos: [
        {
          tipoContato: str(row[idxTipo]),
          nome: str(row[idxNome]),
          cpf: str(row[idxDocumento]),
          email: email ? limparEmails(email) : null,
          telefone: str(row[idxTel1]),
          celular: null,
          cep: str(row[idxCEP]),
          endereco: str(row[idxLogradouro]),
          complemento: str(row[idxComplemento]),
          bairro: str(row[idxBairro]),
          cidade: str(row[idxCidade]),
          uf: null,
          observacoes: null,
        },
      ],
    });
  }
  if (unidades.length === 0) return null;
  return { formatoDetectado: 'tabela-responsaveis', unidades, avisos: [] };
}

/*
 * "tabela-nomeada" — igual à "tabela-responsaveis" em estrutura (uma linha
 * por unidade), mas com cabeçalho explícito para cada coluna (inclusive
 * "Nome" e "CPF/CNPJ", que na "tabela-responsaveis" não têm rótulo próprio).
 * A linha de cabeçalho pode não estar na primeira linha da planilha.
 */
function parseTabelaNomeada(rows: Linha[]): ResultadoImportacaoUnidades | null {
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] ?? [];
    if (
      typeof r[0] === 'string' &&
      r[0].trim() === 'Unidade' &&
      r.some((c) => typeof c === 'string' && c.trim() === 'Nome')
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return null;

  const header = rows[headerIdx];
  const idxDe = (...labels: string[]) =>
    header.findIndex((c) => typeof c === 'string' && labels.includes(norm(c)));
  const idxNome = idxDe('nome');
  const idxTipo = idxDe('tipo');
  const idxTelefone = idxDe('telefone', 'telefone 1');
  const idxCelular = idxDe('celular');
  const idxEndereco = idxDe('endereco', 'logradouro');
  const idxComplemento = idxDe('complemento');
  const idxBairro = idxDe('bairro');
  const idxCidade = idxDe('cidade');
  const idxUf = idxDe('estado', 'uf');
  const idxCep = idxDe('cep');
  const idxCpf = idxDe('cpf/cnpj', 'cpf');
  const idxEmail = idxDe('e-mail', 'email');

  const unidades: UnidadeImportada[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const codigo = str(row[0]);
    if (!codigo || pareceRodape(codigo)) continue;
    const nome = idxNome !== -1 ? str(row[idxNome]) : null;
    const email = idxEmail !== -1 ? str(row[idxEmail]) : null;
    unidades.push({
      identificacao: codigo,
      tipo: null,
      contatos: nome
        ? [
            {
              tipoContato: idxTipo !== -1 ? str(row[idxTipo]) : null,
              nome,
              cpf: idxCpf !== -1 ? str(row[idxCpf]) : null,
              email: email ? limparEmails(email) : null,
              telefone: idxTelefone !== -1 ? str(row[idxTelefone]) : null,
              celular: idxCelular !== -1 ? str(row[idxCelular]) : null,
              cep: idxCep !== -1 ? str(row[idxCep]) : null,
              endereco: idxEndereco !== -1 ? str(row[idxEndereco]) : null,
              complemento:
                idxComplemento !== -1 ? str(row[idxComplemento]) : null,
              bairro: idxBairro !== -1 ? str(row[idxBairro]) : null,
              cidade: idxCidade !== -1 ? str(row[idxCidade]) : null,
              uf: idxUf !== -1 ? str(row[idxUf]) : null,
              observacoes: null,
            },
          ]
        : [],
    });
  }
  if (unidades.length === 0) return null;
  return { formatoDetectado: 'tabela-nomeada', unidades, avisos: [] };
}

function apenasColunaA(row: Linha | undefined): boolean {
  if (!row) return false;
  const a = row[0];
  if (a == null || a === '') return false;
  return row.slice(1).every((c) => c == null || c === '');
}

function pareceRodape(codigo: string): boolean {
  return /^total\b/i.test(codigo);
}

function parseListaSimples(rows: Linha[]): ResultadoImportacaoUnidades | null {
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] ?? [];
    if (
      typeof r[0] === 'string' &&
      r[0].trim() === 'Unidade' &&
      r.slice(1).every((c) => c == null || c === '')
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return null;

  const unidades: UnidadeImportada[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!apenasColunaA(row)) continue;
    const codigo = str(row[0]);
    if (!codigo || pareceRodape(codigo)) continue;
    unidades.push({ identificacao: codigo, tipo: null, contatos: [] });
  }
  if (unidades.length === 0) return null;
  return {
    formatoDetectado: 'lista-simples',
    unidades,
    avisos: [
      'Este modelo traz apenas o código da unidade — os dados do ocupante devem ser preenchidos manualmente depois de importar.',
    ],
  };
}

/*
 * Algumas planilhas exportadas trazem a "área de dados" (dimension) do
 * arquivo desatualizada — por exemplo, o arquivo declara que só a coluna A
 * tem conteúdo, mas na prática as células de B em diante existem e têm
 * dados. Como o SheetJS usa essa área declarada como padrão para decidir o
 * que ler, uma área errada faz colunas inteiras desaparecerem silenciosamente.
 * Recalculamos a área real a partir das células que de fato existem no
 * arquivo antes de ler a planilha, para não confiar nesse valor.
 */
function corrigirRangeSheet(sheet: XLSX.WorkSheet): void {
  let maxRow = 0;
  let maxCol = 0;
  for (const key of Object.keys(sheet)) {
    if (key.startsWith('!')) continue;
    const addr = XLSX.utils.decode_cell(key);
    if (addr.r > maxRow) maxRow = addr.r;
    if (addr.c > maxCol) maxCol = addr.c;
  }
  sheet['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: maxRow, c: maxCol },
  });
}

export function parseImportacaoUnidades(
  buffer: Buffer,
): ResultadoImportacaoUnidades {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  corrigirRangeSheet(sheet);
  const rows = XLSX.utils.sheet_to_json<Linha>(sheet, {
    header: 1,
    raw: true,
    defval: null,
  });

  const tabela = parseTabelaResponsaveis(rows);
  if (tabela) return tabela;

  const nomeada = parseTabelaNomeada(rows);
  if (nomeada) return nomeada;

  const c21 = parseCondominio21(rows);
  if (c21) return c21;

  const simples = parseListaSimples(rows);
  if (simples) return simples;

  return {
    formatoDetectado: 'desconhecido',
    unidades: [],
    avisos: ['Não foi possível reconhecer o modelo desta planilha.'],
  };
}
