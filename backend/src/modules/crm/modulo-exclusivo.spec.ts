/*
 * CRM é módulo exclusivo do Administrativo: toda rota exige o Administrativo e o
 * recurso 'crm' ligado no cadastro do cliente.
 */
import {
  REQUIRE_FEATURE_KEY,
  REQUIRE_MODULE_KEY,
} from '../auth/decorators/require-module.decorator';
import { RECURSOS_EXCLUSIVOS } from '../tenant-modules/recursos-exclusivos';
import { CrmController } from './crm.controller';

describe('CRM como módulo exclusivo', () => {
  it('exige o Administrativo e o recurso crm', () => {
    expect(Reflect.getMetadata(REQUIRE_MODULE_KEY, CrmController)).toEqual([
      'administrativo',
    ]);
    expect(Reflect.getMetadata(REQUIRE_FEATURE_KEY, CrmController)).toBe('crm');
  });

  it('aparece em Módulos exclusivos, dentro do Administrativo', () => {
    expect(RECURSOS_EXCLUSIVOS).toContainEqual(
      expect.objectContaining({
        featureKey: 'crm',
        moduleCode: 'administrativo',
      }),
    );
  });
});
