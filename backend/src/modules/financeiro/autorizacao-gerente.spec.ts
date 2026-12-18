import {
  credenciaisDaAutorizacao,
  podeAlterarValorSemAutorizacao,
  precisaAutorizacao,
  valorMudou,
} from './autorizacao-gerente';

const operador = { userType: 'operador' as const, isMasterTenant: false };
const gerente = { userType: 'gerente' as const, isMasterTenant: false };
const qualidata = { userType: 'operador' as const, isMasterTenant: true };

describe('autorização do gerente para alterar valor de boleto', () => {
  it('compara o valor em centavos', () => {
    expect(valorMudou('150.00', 150)).toBe(false);
    expect(valorMudou(150, '150.004')).toBe(false);
    expect(valorMudou('150.00', 150.01)).toBe(true);
  });

  it('valor não enviado não conta como alteração', () => {
    expect(valorMudou(150, undefined)).toBe(false);
    expect(valorMudou(150, null)).toBe(false);
    expect(valorMudou(150, '')).toBe(false);
  });

  it('gerente e Qualidata alteram sem autorização; operador precisa', () => {
    expect(podeAlterarValorSemAutorizacao(gerente)).toBe(true);
    expect(podeAlterarValorSemAutorizacao(qualidata)).toBe(true);
    expect(podeAlterarValorSemAutorizacao(operador)).toBe(false);
    expect(precisaAutorizacao(operador, 100, 120)).toBe(true);
    expect(precisaAutorizacao(operador, 100, 100)).toBe(false);
    expect(precisaAutorizacao(gerente, 100, 120)).toBe(false);
  });

  it('só aceita login e senha preenchidos como texto', () => {
    expect(credenciaisDaAutorizacao({ login: ' ana ', senha: 'x' })).toEqual({
      login: 'ana',
      senha: 'x',
    });
    expect(credenciaisDaAutorizacao({ login: 'ana', senha: '' })).toBeNull();
    expect(credenciaisDaAutorizacao({ login: ['ana'], senha: 'x' })).toBeNull();
    expect(credenciaisDaAutorizacao('ana:x')).toBeNull();
    expect(credenciaisDaAutorizacao(undefined)).toBeNull();
  });
});
