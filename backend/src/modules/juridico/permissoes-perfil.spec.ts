/*
 * Permissões de perfil no Jurídico: toda rota que grava (POST, PUT, PATCH, DELETE) exige
 * a ação no perfil do usuário (@RequirePermission), com a chave de uma tela do menu.
 * Ficam de fora só as rotas que não gravam nada (perguntas à IA, cálculo sem salvar e
 * preenchimento do modelo de petição). Se nascer uma rota nova sem a permissão, ou com
 * uma chave que não existe no menu, este teste falha.
 */
import 'reflect-metadata';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { REQUIRE_PERMISSION_KEY } from '../auth/decorators/require-permission.decorator';

const SEM_GRAVACAO = new Set([
  'AnamneseController.consultar',
  'CalculosController.processar',
  'PeticaoController.gerar',
  'IaJuridicaController.analisarPublicacao',
  'IaJuridicaController.sugerirPrazos',
  'IaJuridicaController.situacaoProcesso',
]);
const GRAVA = [
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
];

function controllers(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return controllers(caminho);
    return nome.endsWith('.controller.ts') ? [caminho] : [];
  });
}

const chavesDoMenu = new Set(
  [
    ...readFileSync(
      join(__dirname, '..', 'menu', 'menu.service.ts'),
      'utf8',
    ).matchAll(/key: '([^']+)'/g),
  ].map((m) => m[1]),
);

describe('Permissões de perfil no Jurídico', () => {
  const rotas: {
    nome: string;
    exigida?: { resource: string | string[]; action: string };
  }[] = [];
  for (const arquivo of controllers(__dirname)) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(arquivo) as Record<string, unknown>;
    for (const exportado of Object.values(mod)) {
      if (
        typeof exportado !== 'function' ||
        Reflect.getMetadata(PATH_METADATA, exportado) === undefined
      )
        continue;
      const ctrl = exportado as {
        name: string;
        prototype: Record<string, unknown>;
      };
      for (const metodo of Object.getOwnPropertyNames(ctrl.prototype)) {
        const handler = ctrl.prototype[metodo];
        if (metodo === 'constructor' || typeof handler !== 'function') continue;
        const verbo = Reflect.getMetadata(METHOD_METADATA, handler) as
          | RequestMethod
          | undefined;
        if (verbo === undefined || !GRAVA.includes(verbo)) continue;
        rotas.push({
          nome: `${ctrl.name}.${metodo}`,
          exigida: Reflect.getMetadata(REQUIRE_PERMISSION_KEY, handler) as
            | { resource: string | string[]; action: string }
            | undefined,
        });
      }
    }
  }

  it('encontra as rotas que gravam', () => {
    expect(rotas.length).toBeGreaterThan(100);
  });

  it('toda rota que grava exige a ação no perfil', () => {
    const faltando = rotas
      .filter((r) => !r.exigida && !SEM_GRAVACAO.has(r.nome))
      .map((r) => r.nome);
    expect(faltando).toEqual([]);
  });

  it('as chaves usadas existem no menu (as mesmas da matriz de Perfis)', () => {
    const invalidas = rotas.flatMap((r) =>
      [r.exigida?.resource ?? []]
        .flat()
        .filter((k) => !chavesDoMenu.has(k))
        .map((k) => `${r.nome}: ${k}`),
    );
    expect(invalidas).toEqual([]);
  });

  it('as rotas sem gravação continuam livres', () => {
    for (const nome of SEM_GRAVACAO)
      expect(rotas.find((r) => r.nome === nome)?.exigida).toBeUndefined();
  });
});
