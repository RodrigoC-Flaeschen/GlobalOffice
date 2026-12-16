/*
 * Teste de cobertura: TODA rota da API precisa declarar como é protegida.
 *   @RequireModule(...)   → depende de módulo contratado (403 se não contratado)
 *   @NoModuleRequired()   → comum a todos os clientes (declarado de propósito)
 *   @RequireMaster()      → só Qualidata
 *   @Public()             → sem login
 * Se alguém criar um controller novo (ex.: Jurídico) e esquecer o decorator, este
 * teste falha — evitando que um módulo novo nasça acessível para quem não contratou.
 */
import 'reflect-metadata';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import {
  REQUIRE_MODULE_KEY,
  NO_MODULE_REQUIRED_KEY,
} from './decorators/require-module.decorator';
import { REQUIRE_MASTER_KEY } from './decorators/require-master.decorator';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';

const SRC = join(__dirname, '..', '..');

function findControllers(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return findControllers(full);
    return name.endsWith('.controller.ts') ? [full] : [];
  });
}

const PROTECTION_KEYS = [
  REQUIRE_MODULE_KEY,
  NO_MODULE_REQUIRED_KEY,
  REQUIRE_MASTER_KEY,
  IS_PUBLIC_KEY,
];

describe('Cobertura de proteção por módulo', () => {
  const files = findControllers(SRC);

  it('encontra os controllers', () => {
    expect(files.length).toBeGreaterThan(15);
  });

  it('toda rota declara módulo, rota comum, master ou pública', () => {
    const semProtecao: string[] = [];
    for (const file of files) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require(file);
      for (const exported of Object.values(mod)) {
        if (
          typeof exported !== 'function' ||
          Reflect.getMetadata(PATH_METADATA, exported) === undefined
        )
          continue;
        const ctrl = exported as {
          name: string;
          prototype: Record<string, unknown>;
        };
        for (const key of Object.getOwnPropertyNames(ctrl.prototype)) {
          const handler = ctrl.prototype[key];
          if (key === 'constructor' || typeof handler !== 'function') continue;
          if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined)
            continue; // não é rota
          const protegida = PROTECTION_KEYS.some(
            (k) =>
              Reflect.getMetadata(k, handler) !== undefined ||
              Reflect.getMetadata(k, ctrl) !== undefined,
          );
          if (!protegida) semProtecao.push(`${ctrl.name}.${key}`);
        }
      }
    }
    expect(semProtecao).toEqual([]);
  });

  it.each([
    [
      'administrativo/administrativo.controller',
      'AdministrativoController',
      'administrativo',
    ],
    ['financeiro/financeiro.controller', 'FinanceiroController', 'financeiro'],
    ['juridico/foros/foros.controller', 'ForosController', 'juridico'],
    [
      'juridico/pastas-automaticas/pastas-automaticas.controller',
      'PastasAutomaticasController',
      'juridico',
    ],
    [
      'juridico/processos/processos.controller',
      'ProcessosController',
      'juridico',
    ],
    [
      'juridico/andamentos/andamentos.controller',
      'AndamentosController',
      'juridico',
    ],
    ['juridico/prazos/prazos.controller', 'PrazosController', 'juridico'],
    [
      'juridico/prepostos/prepostos.controller',
      'PrepostosController',
      'juridico',
    ],
    [
      'juridico/audiencias/audiencias.controller',
      'AudienciasController',
      'juridico',
    ],
    [
      'juridico/diarios/publicacoes.controller',
      'PublicacoesController',
      'juridico',
    ],
    ['juridico/diarios/diarios.controller', 'DiariosController', 'juridico'],
    [
      'juridico/participantes/participantes.controller',
      'PreParticipantesController',
      'juridico',
    ],
    [
      'juridico/participantes/participantes.controller',
      'TarefasProcessoController',
      'juridico',
    ],
    [
      'juridico/participantes/participantes.controller',
      'TarefasPublicacaoController',
      'juridico',
    ],
    [
      'juridico/financeiro/financeiro-processo.controller',
      'LancamentosController',
      'juridico',
    ],
    [
      'juridico/financeiro/financeiro-processo.controller',
      'AcordosController',
      'juridico',
    ],
    [
      'juridico/honorarios/honorarios.controller',
      'HonorariosController',
      'juridico',
    ],
    [
      'juridico/requisitorios/requisitorios.controller',
      'RequisitoriosController',
      'juridico',
    ],
    [
      'juridico/jurisprudencias/jurisprudencias.controller',
      'JurisprudenciasController',
      'juridico',
    ],
    ['juridico/graficos/graficos.controller', 'GraficosController', 'juridico'],
    ['juridico/calculos/calculos.controller', 'CalculosController', 'juridico'],
    ['juridico/anamnese/anamnese.controller', 'AnamneseController', 'juridico'],
    ['juridico/ia/ia-juridica.controller', 'IaJuridicaController', 'juridico'],
    ['juridico/cobrancas/devedores.controller', 'DevedoresController', 'juridico'],
    ['juridico/cobrancas/relatorios.controller', 'RelatoriosDevedoresController', 'juridico'],
    ['juridico/cobrancas/peticao.controller', 'PeticaoController', 'juridico'],
  ])('%s exige o módulo %s', (path, name, code) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ctrl = require(join(SRC, 'modules', path))[name];
    expect(Reflect.getMetadata(REQUIRE_MODULE_KEY, ctrl)).toEqual([code]);
  });

  it('advogados exigem Jurídico e contas financeiras exigem Financeiro', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { CadastrosController } = require(
      join(SRC, 'modules', 'cadastros', 'cadastros.controller'),
    );
    expect(
      Reflect.getMetadata(
        REQUIRE_MODULE_KEY,
        CadastrosController.prototype.findAllAdvogados,
      ),
    ).toEqual(['juridico']);
    expect(
      Reflect.getMetadata(
        REQUIRE_MODULE_KEY,
        CadastrosController.prototype.findAllContas,
      ),
    ).toEqual(['financeiro']);
  });
});
