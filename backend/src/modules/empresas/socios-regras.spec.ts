import { normalizarSocio } from './socios-regras';

describe('quadro societário', () => {
  it('guarda o CPF só com números e o e-mail em minúsculas', () => {
    expect(
      normalizarSocio({
        nome: ' Ana Souza ',
        cpf: '529.982.247-25',
        email: ' Ana@Escritorio.com ',
        buscarDjen: true,
      }),
    ).toEqual({
      nome: 'Ana Souza',
      nomeBusca: null,
      cpf: '52998224725',
      email: 'ana@escritorio.com',
      buscarDjen: true,
      ativo: true,
    });
  });

  it('recusa CPF inválido', () => {
    expect(normalizarSocio({ nome: 'Ana', cpf: '111.111.111-11' })).toBe(
      'CPF inválido.',
    );
  });

  it('para buscar no DJEN precisa do e-mail', () => {
    expect(normalizarSocio({ nome: 'Ana', buscarDjen: true })).toContain(
      'informe o e-mail',
    );
    expect(normalizarSocio({ nome: 'Ana', buscarDjen: false })).toMatchObject({
      buscarDjen: false,
      email: null,
      cpf: null,
    });
  });
});
