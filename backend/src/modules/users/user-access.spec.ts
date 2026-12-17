import { assertCanGrant, assertCanManageProfiles, assertCanUpdateUser } from './user-access';

const admin = { sub: 'a', userType: 'gerente', perfilId: null, isController: false };
const gerenteRestrito = { sub: 'g', userType: 'gerente', perfilId: 5, isController: false };
const operador = { sub: 'o', userType: 'operador', perfilId: 5, isController: false };
const alvoOperador = { id: 'x', userType: 'operador', perfilId: 5, isController: false };
const alvoAdmin = { id: 'a2', userType: 'gerente', perfilId: null, isController: false };

describe('regras de acesso da tela de Usuários', () => {
  it('operador não altera outro usuário', () => {
    expect(() => assertCanUpdateUser(operador, alvoOperador, { nome: 'x' }, alvoOperador)).toThrow();
  });

  it('no próprio cadastro só dados pessoais', () => {
    const eu = { id: 'o', userType: 'operador', perfilId: 5 };
    expect(() => assertCanUpdateUser(operador, eu, { celular: '1' }, eu)).not.toThrow();
    expect(() => assertCanUpdateUser(operador, eu, { perfilId: null }, eu, { perfilId: 5 })).toThrow();
    expect(() => assertCanUpdateUser(operador, eu, { senha: 'x' }, eu)).toThrow();
    expect(() => assertCanUpdateUser(operador, eu, { modulosAcesso: [] }, eu, { modulosAcesso: null })).toThrow();
    // A grade de horários decide se a batida de ponto está fora do horário.
    expect(() => assertCanUpdateUser(operador, eu, { gradeHorario: 'Noturno' }, eu, { gradeHorario: 'Comercial' })).toThrow();
    expect(() => assertCanUpdateUser(operador, eu, { gradeHorario: 'Comercial' }, eu, { gradeHorario: 'Comercial' })).not.toThrow();
  });

  it('no próprio cadastro, reenviar os mesmos valores (formulário inteiro) é permitido', () => {
    const eu = { id: 'a', userType: 'gerente', perfilId: null };
    const atuais = { perfilId: null, isActive: true, dataExpiracao: new Date('2027-01-31T00:00:00Z'), modulosAcesso: ['financeiro'] };
    expect(() =>
      assertCanUpdateUser(admin, eu, { nome: 'Novo', perfilId: null, isActive: true, dataExpiracao: '2027-01-31', modulosAcesso: ['financeiro'], senha: '' }, eu, atuais),
    ).not.toThrow();
    expect(() => assertCanUpdateUser(admin, eu, { isActive: false }, eu, atuais)).toThrow();
  });

  it('gerente restrito não mexe em quem tem acesso total', () => {
    expect(() => assertCanUpdateUser(gerenteRestrito, alvoAdmin, { nome: 'x' }, alvoAdmin)).toThrow();
  });

  it('gerente restrito não concede acesso total', () => {
    expect(() => assertCanGrant(gerenteRestrito, { userType: 'gerente', perfilId: null })).toThrow();
    expect(() => assertCanGrant(gerenteRestrito, { userType: 'operador', perfilId: null })).not.toThrow();
  });

  it('administrador altera outros usuários e concede acesso', () => {
    expect(() =>
      assertCanUpdateUser(admin, alvoOperador, { perfilId: null, senha: 'Nova1234' }, { userType: 'operador', perfilId: null }),
    ).not.toThrow();
  });

  it('perfis: só quem tem acesso total', () => {
    expect(() => assertCanManageProfiles(operador)).toThrow();
    expect(() => assertCanManageProfiles(gerenteRestrito)).toThrow();
    expect(() => assertCanManageProfiles(admin)).not.toThrow();
  });
});
