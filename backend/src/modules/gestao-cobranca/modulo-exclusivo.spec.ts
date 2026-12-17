/*
 * Gestão de Cobrança é módulo exclusivo: toda rota dela exige o Financeiro e o recurso
 * 'gestao-cobranca' ligado no cadastro do cliente. Falha se um controller novo da pasta
 * nascer sem a trava.
 */
import { readdirSync } from 'fs';
import { join } from 'path';
import {
  REQUIRE_FEATURE_KEY,
  REQUIRE_MODULE_KEY,
} from '../auth/decorators/require-module.decorator';
import { RECURSOS_EXCLUSIVOS } from '../tenant-modules/recursos-exclusivos';

describe('Gestão de Cobrança como módulo exclusivo', () => {
  const controllers = readdirSync(__dirname)
    .filter((f) => f.endsWith('.controller.ts'))
    .flatMap((f) =>
      Object.values(
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require(join(__dirname, f)) as Record<string, unknown>,
      ).filter(
        (v): v is new (...a: unknown[]) => unknown => typeof v === 'function',
      ),
    );

  it('acha os controllers da pasta', () => {
    expect(controllers.length).toBeGreaterThanOrEqual(9);
  });

  it.each(controllers.map((c) => [c.name, c] as const))(
    '%s exige o Financeiro e o recurso gestao-cobranca',
    (_nome, c) => {
      expect(Reflect.getMetadata(REQUIRE_MODULE_KEY, c)).toEqual(
        expect.arrayContaining(['financeiro']),
      );
      expect(Reflect.getMetadata(REQUIRE_FEATURE_KEY, c)).toBe(
        'gestao-cobranca',
      );
    },
  );

  it('aparece em Módulos exclusivos, dentro do Financeiro', () => {
    expect(RECURSOS_EXCLUSIVOS).toContainEqual(
      expect.objectContaining({
        featureKey: 'gestao-cobranca',
        moduleCode: 'financeiro',
      }),
    );
  });
});
