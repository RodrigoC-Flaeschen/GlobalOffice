import { ForbiddenException } from '@nestjs/common';
import {
  stripProtectedFields,
  stripTenantKeysDeep,
  tenantIdOf,
  tenantWhere,
} from './tenant-scope';

describe('tenant-scope', () => {
  describe('tenantIdOf', () => {
    it('retorna o tenant do usuário', () => {
      expect(tenantIdOf({ tenantId: 'abc' })).toBe('abc');
      expect(tenantWhere({ tenantId: 'abc' })).toEqual({ tenantId: 'abc' });
    });

    it.each([null, undefined, ''])(
      'lança 403 quando o tenant é %p (nunca devolve filtro vazio)',
      (tenantId) => {
        expect(() => tenantIdOf({ tenantId: tenantId as any })).toThrow(
          ForbiddenException,
        );
      },
    );

    it('lança 403 sem usuário', () => {
      expect(() => tenantIdOf(undefined)).toThrow(ForbiddenException);
    });
  });

  describe('stripProtectedFields', () => {
    it('remove id, tenant e datas de controle, mantendo o resto', () => {
      const body = {
        id: 99,
        tenantId: 'outro',
        tenant_id: 'outro',
        createdAt: 'x',
        deletedAt: 'x',
        chave: 1,
        descricao: 'ok',
        valor: 10,
      };
      expect(stripProtectedFields(body)).toEqual({
        descricao: 'ok',
        valor: 10,
      });
      expect(body.id).toBe(99); // não altera o original
    });

    it('aceita valores vazios', () => {
      expect(stripProtectedFields(null)).toEqual({});
      expect(stripProtectedFields(undefined)).toEqual({});
    });
  });

  describe('stripTenantKeysDeep', () => {
    it('remove tenantId/tenant_id em qualquer nível do payload', () => {
      const body = {
        tenantId: 'a',
        nome: 'x',
        parcelas: [
          { tenant_id: 'b', valor: 1 },
          { tenantId: 'c', valor: 2 },
        ],
        nested: { deep: { tenantId: 'd', keep: true } },
      };
      stripTenantKeysDeep(body);
      expect(body).toEqual({
        nome: 'x',
        parcelas: [{ valor: 1 }, { valor: 2 }],
        nested: { deep: { keep: true } },
      });
    });
  });
});
