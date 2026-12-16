/*
 * ForosService — cadastro de foros do Jurídico.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { ForoEntity } from './foro.entity';
import { CreateForoDto, ListarForosDto, UpdateForoDto } from './dto/foro.dto';

@Injectable()
export class ForosService {
  constructor(
    @InjectRepository(ForoEntity)
    private readonly repo: Repository<ForoEntity>,
  ) {}

  async listar(filtro: ListarForosDto) {
    const { page = 1, limit = 20 } = filtro;
    const qb = this.repo.createQueryBuilder('f');
    if (filtro.uf) qb.andWhere('f.uf = :uf', { uf: filtro.uf });
    if (filtro.grupo) qb.andWhere('f.grupo = :grupo', { grupo: filtro.grupo });
    if (filtro.situacao === 'sem-api')
      qb.andWhere("COALESCE(TRIM(f.apiParametro), '') = ''");
    if (filtro.situacao === 'sem-uso')
      qb.andWhere(
        'NOT EXISTS (SELECT 1 FROM jur_processos p WHERE p.foro_id = f.id AND p.deleted_at IS NULL)',
      );
    const busca = filtro.busca?.trim();
    if (busca) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('f.descricao ILIKE :busca')
            .orWhere('f.sigla ILIKE :busca')
            .orWhere('f.comarca ILIKE :busca'),
        ),
        { busca: `%${busca.replace(/[\\%_]/g, '\\$&')}%` },
      );
    }
    // A coluna vem de uma lista fechada (ORDENS_FORO), validada no DTO.
    const direcao = filtro.direcao === 'desc' ? 'DESC' : 'ASC';
    const ordem = filtro.ordem ?? 'descricao';
    if (ordem !== 'id') qb.orderBy(`f.${ordem}`, direcao, 'NULLS LAST');
    const [data, total] = await qb
      .addOrderBy('f.id', ordem === 'id' ? direcao : 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async buscar(id: number): Promise<ForoEntity> {
    const foro = await this.repo.findOne({ where: { id } });
    if (!foro) throw new NotFoundException('Foro não encontrado');
    return foro;
  }

  async criar(dto: CreateForoDto): Promise<ForoEntity> {
    return this.repo.save(this.repo.create(stripProtectedFields(dto)));
  }

  async atualizar(id: number, dto: UpdateForoDto): Promise<ForoEntity> {
    const foro = await this.buscar(id);
    Object.assign(foro, stripProtectedFields(dto));
    return this.repo.save(foro);
  }

  async remover(id: number): Promise<void> {
    await this.buscar(id);
    await this.repo.softDelete({ id });
  }
}
