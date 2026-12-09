import * as XLSX from 'xlsx';

export interface LinhaImportacao {
  unidade: string | null;
  proprietario: string | null;
  vencimento: string | null;
  valor: number | null;
}

export interface ResultadoImportacao {
  formatoDetectado: 'detalhado' | 'resumido' | 'desconhecido';
  linhas: LinhaImportacao[];
  avisos: string[];
  proprietariosSemUnidade: string[];
}

type Celula = string | number | null;
type Linha = Celula[];

/*
 * Dois modelos de relatório de inadimplência (JR Office Assessoria Condominial)
 * são suportados:
 *
 * "detalhado" — cabeçalho "Unidade | Mês Ref | Vencimento | Valor | ...".
 * Cada bloco tem uma linha só com o código da unidade, depois (opcional)
 * uma linha só com o nome do proprietário, depois as linhas de cobrança.
 *
 * "resumido" — linhas "Unidade: <código>" seguidas de uma linha de
 * cabeçalho própria do bloco (as colunas mudam de posição de bloco para
 * bloco) e das linhas de cobrança. Esse modelo não traz o nome do
 * proprietário.
 */

const UNIDADE_REGEX = /^[A-Za-z0-9]+-[A-Za-z0-9]+$/;
const IGNORAR_TEXTOS = ['group software', 'condomínio21', 'condominio21'];

function excelSerialParaIso(serial: number): string {
  const epoch = Date.UTC(1899, 11, 30);
  const ms = serial * 24 * 60 * 60 * 1000;
  return new Date(epoch + ms).toISOString().slice(0, 10);
}

function ehCodigoUnidade(v: string): boolean {
  return UNIDADE_REGEX.test(v.trim());
}

function linhaEmBranco(r: Linha | undefined): boolean {
  if (!r) return true;
  return r.every((c) => c == null || c === '');
}

function apenasColunaA(r: Linha | undefined): boolean {
  if (!r) return false;
  const a = r[0];
  if (a == null || a === '') return false;
  return r.slice(1).every((c) => c == null || c === '');
}

function parseDetalhado(rows: Linha[]): ResultadoImportacao | null {
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] ?? [];
    if (String(r[0]).trim() === 'Unidade' && String(r[3]).trim() === 'Valor') {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return null;

  const linhas: LinhaImportacao[] = [];
  const avisos: string[] = [];
  const proprietariosSemUnidade: string[] = [];
  let i = headerIdx + 1;

  while (i < rows.length) {
    while (i < rows.length && linhaEmBranco(rows[i])) i++;
    if (i >= rows.length) break;
    const r = rows[i];
    if (!apenasColunaA(r)) {
      i++;
      continue;
    }

    const primeiro = String(r[0]).trim();
    let j = i + 1;
    while (j < rows.length && linhaEmBranco(rows[j])) j++;

    let codigo: string | null = null;
    let proprietario: string | null = null;

    if (ehCodigoUnidade(primeiro)) {
      codigo = primeiro;
      const proxima = rows[j];
      if (j < rows.length && apenasColunaA(proxima) && !String(proxima[0]).startsWith("Total '")) {
        proprietario = String(proxima[0]).trim();
        j++;
        while (j < rows.length && linhaEmBranco(rows[j])) j++;
      }
    } else if (
      !primeiro.startsWith("Total '") &&
      !IGNORAR_TEXTOS.some((t) => primeiro.toLowerCase().includes(t))
    ) {
      // Provavelmente o nome do proprietário, mas sem o código da unidade
      // registrado no relatório — não descartamos o lançamento, só
      // deixamos para o usuário completar a unidade manualmente.
      proprietario = primeiro;
      if (!proprietariosSemUnidade.includes(primeiro)) proprietariosSemUnidade.push(primeiro);
    } else {
      i = j;
      continue;
    }

    while (j < rows.length) {
      const dr = rows[j];
      if (linhaEmBranco(dr)) break;
      const da = dr[0];
      const ehLinhaTotal =
        (da != null && String(da).startsWith("Total '")) ||
        (dr[2] != null && String(dr[2]).startsWith("Total '"));
      if (ehLinhaTotal) {
        j++;
        continue;
      }
      if (apenasColunaA(dr)) break;

      const venc = dr[2];
      const valor = dr[3];
      if (typeof venc === 'number' && typeof valor === 'number') {
        linhas.push({
          unidade: codigo,
          proprietario,
          vencimento: excelSerialParaIso(venc),
          valor: Math.round(valor * 100) / 100,
        });
      }
      j++;
    }
    i = j;
  }

  return { formatoDetectado: 'detalhado', linhas, avisos, proprietariosSemUnidade };
}

function parseResumido(rows: Linha[]): ResultadoImportacao | null {
  const linhas: LinhaImportacao[] = [];
  let encontrouAlgum = false;
  let i = 0;

  while (i < rows.length) {
    const r = rows[i] ?? [];
    const a = r[0];
    if (typeof a === 'string' && a.trim().startsWith('Unidade:')) {
      encontrouAlgum = true;
      const unidade = a.trim().replace(/^Unidade:\s*/, '');
      const headerRow = rows[i + 1] ?? [];
      const colMap: Record<string, number> = {};
      headerRow.forEach((val, idx) => {
        if (typeof val === 'string' && val.trim()) colMap[val.trim()] = idx;
      });
      const vencCol = colMap['Venc.'];
      const principalCol = colMap['Principal'];

      let j = i + 2;
      while (j < rows.length) {
        const dr = rows[j] ?? [];
        const da = dr[0];
        if (da == null || da === '') {
          j++;
          break;
        }
        if (typeof da === 'string' && (da.startsWith('Total do mês') || da.startsWith('Total da unidade'))) {
          j++;
          continue;
        }
        if (typeof da === 'string' && da.trim().startsWith('Unidade:')) break;

        const venc = vencCol != null ? dr[vencCol] : null;
        const principal = principalCol != null ? dr[principalCol] : null;
        if (typeof venc === 'number' && typeof principal === 'number') {
          linhas.push({
            unidade,
            proprietario: null,
            vencimento: excelSerialParaIso(venc),
            valor: Math.round(principal * 100) / 100,
          });
        }
        j++;
      }
      i = j;
    } else {
      i++;
    }
  }

  if (!encontrouAlgum) return null;
  return {
    formatoDetectado: 'resumido',
    linhas,
    avisos: ['Este modelo de planilha não traz o nome do proprietário — apenas o código da unidade e o valor principal (sem multa/juros).'],
    proprietariosSemUnidade: [],
  };
}

export function parseImportacaoExcel(buffer: Buffer): ResultadoImportacao {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Linha>(sheet, { header: 1, raw: true, defval: null });

  const detalhado = parseDetalhado(rows);
  if (detalhado && detalhado.linhas.length > 0) return detalhado;

  const resumido = parseResumido(rows);
  if (resumido && resumido.linhas.length > 0) return resumido;

  return {
    formatoDetectado: 'desconhecido',
    linhas: [],
    avisos: ['Não foi possível reconhecer o modelo desta planilha.'],
    proprietariosSemUnidade: [],
  };
}
