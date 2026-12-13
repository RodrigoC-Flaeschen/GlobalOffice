/*
 * Roda dentro de uma thread separada (ver planilha-isolada.ts): lê a planilha enviada.
 */
import { parentPort, workerData } from 'worker_threads';
import { parseImportacaoExcel } from './importacao-excel.util';
import { parseImportacaoUnidades } from './importacao-unidades.util';

const { tipo, buffer } = workerData as { tipo: 'excel' | 'unidades'; buffer: Uint8Array };
try {
  const b = Buffer.from(buffer);
  const resultado = tipo === 'unidades' ? parseImportacaoUnidades(b) : parseImportacaoExcel(b);
  parentPort!.postMessage({ ok: true, resultado });
} catch (e) {
  parentPort!.postMessage({ ok: false, erro: (e as Error)?.message ?? 'Planilha inválida' });
}
