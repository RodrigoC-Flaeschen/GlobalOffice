import { ConflictException } from '@nestjs/common';
import {
  garantirCnpjUnico,
  mensagemCnpjRepetido,
  precisaConferirCnpj,
  somenteDigitos,
} from './cnpj-unico';
import { EmpresasService } from 'src/modules/empresas/empresas.service';
import { EscritoriosService } from 'src/modules/escritorios/escritorios.service';
import { EmpresaEntity } from 'src/modules/empresas/entities/empresa.entity';
import { EscritorioEntity } from 'src/modules/escritorios/entities/escritorio.entity';
import { CreateEmpresaDto } from 'src/modules/empresas/dto/create-empresa.dto';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { ObjectLiteral, Repository } from 'typeorm';

type Filtro = { sql: string; params?: Record<string, unknown> };
interface ConsultaFalsa {
  where(sql: string, params?: Record<string, unknown>): ConsultaFalsa;
  andWhere(sql: string, params?: Record<string, unknown>): ConsultaFalsa;
  getOne(): Promise<unknown>;
}

/** Repositório falso: o "banco" devolve `achado` na busca por CNPJ e guarda os filtros usados. */
function repoFalso<T extends ObjectLiteral>(
  achado: Partial<T> | null,
  gravado?: Partial<T>,
) {
  const filtros: Filtro[] = [];
  const consulta: ConsultaFalsa = {
    where(sql, params) {
      filtros.push({ sql, params });
      return consulta;
    },
    andWhere(sql, params) {
      filtros.push({ sql, params });
      return consulta;
    },
    getOne: () => Promise.resolve(achado),
  };
  const createQueryBuilder = jest.fn(() => consulta);
  const save = jest.fn((x: T) => Promise.resolve(x));
  const repo = {
    createQueryBuilder,
    save,
    create: (x: T) => x,
    findOne: jest.fn(() => Promise.resolve(gravado ?? null)),
  } as unknown as Repository<T>;
  return { repo, filtros, save, createQueryBuilder };
}

const usuario = {
  sub: 1,
  tenantId: '11111111-1111-1111-1111-111111111111',
} as unknown as JwtPayload;
const TENANT = '11111111-1111-1111-1111-111111111111';

describe('CNPJ único em Empresas e Escritórios', () => {
  it('compara só os números, com ou sem máscara', () => {
    expect(somenteDigitos('11.222.333/0001-81')).toBe('11222333000181');
    expect(somenteDigitos(null)).toBe('');
  });

  it('só confere quando veio CNPJ e ele mudou', () => {
    expect(precisaConferirCnpj('11.222.333/0001-81')).toBe(true);
    expect(precisaConferirCnpj('')).toBe(false);
    expect(precisaConferirCnpj(undefined)).toBe(false);
    // mesmo CNPJ, só com máscara diferente: não confere (dado antigo não trava a alteração)
    expect(precisaConferirCnpj('11222333000181', '11.222.333/0001-81')).toBe(
      false,
    );
    expect(
      precisaConferirCnpj('11.222.333/0001-81', '99.999.999/0001-99'),
    ).toBe(true);
  });

  it('a mensagem diz quem já usa o CNPJ', () => {
    expect(mensagemCnpjRepetido('a empresa Alfa Ltda')).toBe(
      'Este CNPJ já está cadastrado para a empresa Alfa Ltda.',
    );
  });

  it('procura só no cliente logado e ignora o próprio registro', async () => {
    const { repo, filtros } = repoFalso<EmpresaEntity>(null);
    await garantirCnpjUnico(repo, TENANT, '11.222.333/0001-81', () => 'x', 7);
    expect(filtros[0]).toEqual({
      sql: 'r.tenant_id = :tenantId',
      params: { tenantId: TENANT },
    });
    expect(filtros[1].params).toEqual({ digitos: '11222333000181' });
    expect(filtros[2]).toEqual({
      sql: 'r.id <> :ignorarId',
      params: { ignorarId: 7 },
    });
  });

  it('Empresas: recusa CNPJ de outra empresa (409) e não grava', async () => {
    const { repo, save } = repoFalso<EmpresaEntity>({
      id: 3,
      razaoSocial: 'Alfa Ltda',
      cnpj: '11.222.333/0001-81',
    });
    const service = new EmpresasService(repo);
    await expect(
      service.create(
        { razaoSocial: 'Beta', cnpj: '11222333000181' } as CreateEmpresaDto,
        usuario,
      ),
    ).rejects.toThrow(
      new ConflictException(
        'Este CNPJ já está cadastrado para a empresa Alfa Ltda.',
      ),
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('Empresas: alterar outro campo de cadastro antigo não confere o CNPJ', async () => {
    const { repo, save, createQueryBuilder } = repoFalso<EmpresaEntity>(
      { id: 3 },
      {
        id: 5,
        razaoSocial: 'Beta',
        cnpj: '11.222.333/0001-81',
        tenantId: TENANT,
      },
    );
    const service = new EmpresasService(repo);
    await service.update(
      5,
      {
        razaoSocial: 'Beta Nova',
        cnpj: '11.222.333/0001-81',
      } as CreateEmpresaDto,
      usuario,
    );
    expect(createQueryBuilder).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalled();
  });

  it('Escritórios: recusa CNPJ de outro escritório (409)', async () => {
    const { repo, save } = repoFalso<EscritorioEntity>({
      id: 2,
      escritorio: 'Matriz',
      cnpj: '11.222.333/0001-81',
    });
    const service = new EscritoriosService(repo);
    await expect(
      service.create(
        { escritorio: 'Filial', cnpj: '11.222.333/0001-81' },
        usuario,
      ),
    ).rejects.toThrow('Este CNPJ já está cadastrado para o escritório Matriz.');
    expect(save).not.toHaveBeenCalled();
  });

  it('Escritórios: CNPJ livre grava normalmente', async () => {
    const { repo, save } = repoFalso<EscritorioEntity>(null);
    const service = new EscritoriosService(repo);
    await service.create(
      { escritorio: 'Filial', cnpj: '11.222.333/0001-81' },
      usuario,
    );
    expect(save).toHaveBeenCalled();
  });
});
