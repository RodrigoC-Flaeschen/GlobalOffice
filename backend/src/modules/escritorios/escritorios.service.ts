/*
 * EscritoriosService — CRUD de escritórios.
 * Cada cliente tem o próprio banco: as consultas não precisam filtrar por cliente.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EscritorioEntity } from './entities/escritorio.entity';
import { stripProtectedFields } from 'src/common/tenant';
import {
  garantirCnpjUnico,
  precisaConferirCnpj,
} from 'src/common/documento/cnpj-unico';

@Injectable()
export class EscritoriosService {
  constructor(
    @InjectRepository(EscritorioEntity)
    private readonly repo: Repository<EscritorioEntity>,
  ) {}

  async findAll(
    empresaId?: number,
  ): Promise<EscritorioEntity[]> {
    const where: any = {};
    if (empresaId) where.empresaId = empresaId;
    return this.repo.find({ where, order: { escritorio: 'ASC' } });
  }

  async findOne(
    id: number
  ): Promise<EscritorioEntity> {
    const where: any = { id };
    const entity = await this.repo.findOne({ where });
    if (!entity) throw new NotFoundException('Escritório não encontrado');
    return entity;
  }

  /** Recusa um CNPJ que já é de outro escritório do mesmo cliente. */
  private async conferirCnpj(
    cnpj: string | null | undefined,
    ignorarId?: number,
  ) {
    await garantirCnpjUnico(
      this.repo,
      cnpj,
      (e) => `o escritório ${e.escritorio}`,
      ignorarId,
    );
  }

  async create(
    body: Partial<EscritorioEntity>
  ): Promise<EscritorioEntity> {
    if (precisaConferirCnpj(body.cnpj))
      await this.conferirCnpj(body.cnpj);
    const entity = this.repo.create(stripProtectedFields(body));
    return this.repo.save(entity);
  }

  async update(
    id: number,
    body: Partial<EscritorioEntity>
  ): Promise<EscritorioEntity> {
    const entity = await this.findOne(id);
    if (precisaConferirCnpj(body.cnpj, entity.cnpj))
      await this.conferirCnpj(body.cnpj, id);
    Object.assign(entity, stripProtectedFields(body));
    return this.repo.save(entity);
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.repo.softDelete({ id });
  }
}
