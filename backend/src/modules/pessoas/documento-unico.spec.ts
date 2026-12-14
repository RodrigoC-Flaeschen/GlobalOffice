import { ConflictException } from '@nestjs/common';
import { PessoasService } from './pessoas.service';
import {
  INDICE_DOCUMENTO_UNICO,
  isErroDocumentoDuplicado,
  lerDocumento,
  mensagemDocumentoDuplicado,
} from './documento-unico';

describe('CPF/CNPJ no cadastro de pessoas', () => {
  describe('lerDocumento', () => {
    it('padroniza a máscara, venha o CPF com ou sem pontos', () => {
      expect(lerDocumento({ tipo: 'pf', cpf: '00313446156' })).toBe('003.134.461-56');
      expect(lerDocumento({ tipo: 'pf', cpf: '003.134.461-56' })).toBe('003.134.461-56');
      expect(lerDocumento({ cpfCnpj: ' 003 134 461 56 ' })).toBe('003.134.461-56');
    });

    it('lê o CNPJ quando a pessoa é jurídica', () => {
      expect(lerDocumento({ tipo: 'pj', cnpj: '11222333000181' })).toBe('11.222.333/0001-81');
    });

    it('campo vazio vira null; campo ausente não mexe no que está gravado', () => {
      expect(lerDocumento({ tipo: 'pf', cpf: '' })).toBeNull();
      expect(lerDocumento({ cpfCnpj: '...-' })).toBeNull();
      expect(lerDocumento({ nome: 'Só o nome' })).toBeUndefined();
    });
  });

  it('mensagem diz de quem é o documento e o que fazer', () => {
    expect(mensagemDocumentoDuplicado({ id: 7, nome: 'Maria', ativo: true, cpfCnpj: '003.134.461-56' }))
      .toBe('Este CPF já está cadastrado para "Maria" (código 7). Abra esse cadastro em vez de criar outro.');
    expect(mensagemDocumentoDuplicado({ id: 9, nome: 'ACME', ativo: false, cpfCnpj: '11.222.333/0001-81' }))
      .toContain('Este CNPJ já está cadastrado para "ACME" (código 9). O cadastro está desativado');
  });

  it('reconhece só o erro do índice único de CPF/CNPJ', () => {
    expect(isErroDocumentoDuplicado({ code: '23505', constraint: INDICE_DOCUMENTO_UNICO })).toBe(true);
    expect(isErroDocumentoDuplicado({ driverError: { code: '23505', constraint: INDICE_DOCUMENTO_UNICO } })).toBe(true);
    expect(isErroDocumentoDuplicado({ code: '23505', constraint: 'outro_indice' })).toBe(false);
    expect(isErroDocumentoDuplicado(new Error('qualquer'))).toBe(false);
  });

  describe('PessoasService', () => {
    const user = { sub: 'u1', tenantId: 't1', isMasterTenant: false } as any;
    let existente: any;
    let filtros: Array<{ sql: string; params?: any }>;
    let salvas: any[];
    let repo: any;
    let service: PessoasService;

    beforeEach(() => {
      existente = null;
      filtros = [];
      salvas = [];
      const qb: any = {
        select: () => qb,
        where: (sql: string, params?: any) => (filtros.push({ sql, params }), qb),
        andWhere: (sql: string, params?: any) => (filtros.push({ sql, params }), qb),
        orderBy: () => qb,
        getOne: async () => existente,
      };
      repo = {
        createQueryBuilder: () => qb,
        create: (x: any) => ({ ...x }),
        save: jest.fn(async (x: any) => (salvas.push(x), { id: x.id ?? 100, ...x })),
        findOne: jest.fn(),
        query: jest.fn(async () => []),
      };
      const nada: any = {};
      service = new PessoasService(repo, nada, nada, nada, nada, nada, nada, nada, nada, nada, nada);
    });

    it('recusa cadastrar outra pessoa com o mesmo CPF (com ou sem máscara) no mesmo cliente', async () => {
      existente = { id: 1, nome: 'Fulano', ativo: true, cpfCnpj: '003.134.461-56' };
      await expect(service.create(user, { tipo: 'pf', nome: 'Outro', cpf: '00313446156' }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
      // A busca é feita só com os números e só dentro do cliente do usuário.
      expect(filtros).toEqual(expect.arrayContaining([
        { sql: 'p.tenant_id = :tenantId', params: { tenantId: 't1' } },
        expect.objectContaining({ params: { digitos: '00313446156' } }),
      ]));
    });

    it('cadastra quando o CPF é novo, gravando com a máscara padrão', async () => {
      await service.create(user, { tipo: 'pf', nome: 'Novo', cpf: '00313446156' });
      expect(salvas[0]).toMatchObject({ cpfCnpj: '003.134.461-56', tenantId: 't1' });
    });

    it('pessoa sem CPF não é bloqueada', async () => {
      existente = { id: 1, nome: 'Qualquer', ativo: true, cpfCnpj: null };
      await service.create(user, { tipo: 'pf', nome: 'Sem documento', cpf: '' });
      expect(salvas).toHaveLength(1);
      expect(salvas[0].cpfCnpj).toBeNull();
    });

    it('clique duplo: o índice do banco segura a segunda gravação com mensagem clara', async () => {
      repo.save.mockImplementationOnce(async () => {
        existente = { id: 5, nome: 'Primeira', ativo: true, cpfCnpj: '003.134.461-56' };
        throw { code: '23505', constraint: INDICE_DOCUMENTO_UNICO };
      });
      await expect(service.create(user, { tipo: 'pf', nome: 'Segunda', cpf: '003.134.461-56' }))
        .rejects.toThrow('Este CPF já está cadastrado para "Primeira" (código 5)');
    });

    it('ao alterar, recusa trocar para um CPF de outra pessoa', async () => {
      repo.findOne.mockResolvedValue({ id: 2, tenantId: 't1', nome: 'Beltrano', cpfCnpj: '111.111.111-11' });
      existente = { id: 1, nome: 'Fulano', ativo: true, cpfCnpj: '003.134.461-56' };
      await expect(service.update(2, user, { tipo: 'pf', cpf: '003.134.461-56' }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(filtros).toEqual(expect.arrayContaining([{ sql: 'p.id <> :ignorarId', params: { ignorarId: 2 } }]));
    });

    it('ao alterar sem mudar o CPF, não bloqueia (permite corrigir cadastros repetidos antigos)', async () => {
      repo.findOne.mockResolvedValue({ id: 2, tenantId: 't1', nome: 'Beltrano', cpfCnpj: '003.134.461-56' });
      existente = { id: 1, nome: 'Fulano', ativo: true, cpfCnpj: '003.134.461-56' };
      await service.update(2, user, { tipo: 'pf', nome: 'Beltrano Silva', cpf: '00313446156' });
      expect(salvas[0]).toMatchObject({ nome: 'Beltrano Silva', cpfCnpj: '003.134.461-56' });
      expect(repo.query).not.toHaveBeenCalled();
    });

    it('verificarDocumento avisa a tela antes de salvar', async () => {
      expect(await service.verificarDocumento(user, '003.134.461-56')).toEqual({ existe: false });
      existente = { id: 1, nome: 'Fulano', ativo: false, cpfCnpj: '003.134.461-56' };
      const r = await service.verificarDocumento(user, '003.134.461-56');
      expect(r).toMatchObject({ existe: true, pessoa: { id: 1, nome: 'Fulano', ativo: false } });
      expect(r.mensagem).toContain('desativado');
    });
  });
});
