/*
 * Leitura de planilhas enviadas pelos usuários, isolada do resto da API.
 *
 * A biblioteca "xlsx" do npm (0.18.5) tem falhas conhecidas com arquivos maliciosos
 * (poluição de protótipo e expressões que travam o processador) e a versão corrigida
 * não é publicada no npm. Por isso a leitura roda numa thread separada (Worker): o que
 * um arquivo malicioso estragar fica só nela, que é descartada no fim; e se demorar
 * demais (travamento), é encerrada e a importação é recusada.
 */
import { BadRequestException } from '@nestjs/common';
import { existsSync } from 'fs';
import { join } from 'path';
import { Worker } from 'worker_threads';
import type { ResultadoImportacao } from './importacao-excel.util';
import type { ResultadoImportacaoUnidades } from './importacao-unidades.util';

const TEMPO_MAXIMO_MS = 20_000;

function arquivoDoWorker(): { file: string; execArgv: string[] } {
  const js = join(__dirname, 'planilha.worker.js');
  if (existsSync(js)) return { file: js, execArgv: [] };
  // Desenvolvimento/testes (código .ts sem compilar).
  return {
    file: join(__dirname, 'planilha.worker.ts'),
    execArgv: ['-r', 'ts-node/register/transpile-only', '-r', 'tsconfig-paths/register'],
  };
}

function lerIsolado<T>(tipo: 'excel' | 'unidades', buffer: Buffer): Promise<T> {
  const { file, execArgv } = arquivoDoWorker();
  return new Promise<T>((resolve, reject) => {
    const worker = new Worker(file, {
      workerData: { tipo, buffer: new Uint8Array(buffer) },
      execArgv,
      resourceLimits: { maxOldGenerationSizeMb: 512 },
    });
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(new BadRequestException('A planilha demorou demais para ser lida. Confira o arquivo.'));
    }, TEMPO_MAXIMO_MS);
    worker.once('message', (m: { ok: boolean; resultado?: T; erro?: string }) => {
      clearTimeout(timer);
      void worker.terminate();
      if (m.ok) resolve(m.resultado as T);
      else reject(new BadRequestException(`Não foi possível ler a planilha: ${m.erro}`));
    });
    worker.once('error', (e) => {
      clearTimeout(timer);
      reject(new BadRequestException(`Não foi possível ler a planilha: ${e.message}`));
    });
  });
}

export const lerPlanilhaInadimplencia = (buffer: Buffer) =>
  lerIsolado<ResultadoImportacao>('excel', buffer);

export const lerPlanilhaUnidades = (buffer: Buffer) =>
  lerIsolado<ResultadoImportacaoUnidades>('unidades', buffer);
