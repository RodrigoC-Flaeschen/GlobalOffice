import { hasFullAccess } from './full-access';

describe('hasFullAccess', () => {
  it('Qualidata (master) tem acesso total', () => {
    expect(hasFullAccess({ isMasterTenant: true, userType: 'operador' })).toBe(
      true,
    );
  });

  it('usuário controller tem acesso total', () => {
    expect(
      hasFullAccess({ isController: true, userType: 'operador', perfilId: 3 }),
    ).toBe(true);
  });

  it('gerente sem perfil tem acesso total aos módulos contratados', () => {
    expect(
      hasFullAccess({
        isController: false,
        userType: 'gerente',
        perfilId: null,
      }),
    ).toBe(true);
    expect(hasFullAccess({ isController: false, userType: 'gerente' })).toBe(
      true,
    );
  });

  it('gerente com perfil segue as permissões do perfil', () => {
    expect(
      hasFullAccess({ isController: false, userType: 'gerente', perfilId: 7 }),
    ).toBe(false);
  });

  it('operador depende do perfil, mesmo sem perfil configurado', () => {
    expect(
      hasFullAccess({
        isController: false,
        userType: 'operador',
        perfilId: null,
      }),
    ).toBe(false);
    expect(
      hasFullAccess({ isController: false, userType: 'operador', perfilId: 2 }),
    ).toBe(false);
  });

  it('sem usuário, sem acesso', () => {
    expect(hasFullAccess(null)).toBe(false);
  });
});
