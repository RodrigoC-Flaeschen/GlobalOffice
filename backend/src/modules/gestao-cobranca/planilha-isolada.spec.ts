import * as XLSX from 'xlsx';
import { lerPlanilhaInadimplencia } from './planilha-isolada';
import { parseImportacaoExcel } from './importacao-excel.util';

describe('leitura de planilha isolada (thread separada)', () => {
  it('dá o mesmo resultado que a leitura direta', async () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Unidade', 'Proprietário', 'Vencimento', 'Valor'],
      ['101', 'Maria', '10/01/2026', 150.5],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'P1');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const direto = parseImportacaoExcel(buf);
    const isolado = await lerPlanilhaInadimplencia(buf);
    expect(JSON.parse(JSON.stringify(isolado))).toEqual(JSON.parse(JSON.stringify(direto)));
  }, 30000);

  it('arquivo estranho não derruba nem contamina a API', async () => {
    await lerPlanilhaInadimplencia(Buffer.from('{"__proto__":{"poluido":1}}')).catch(() => undefined);
    expect(({} as Record<string, unknown>).poluido).toBeUndefined();
  }, 30000);
});
