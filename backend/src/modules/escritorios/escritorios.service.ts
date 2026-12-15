/*
 * EscritoriosService — CRUD de escritórios.
 * Todas as operações são filtradas por tenant_id do JWT.
 * A Qualidata (master) também é um tenant e usa o próprio tenant_id.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EscritorioEntity } from './entities/escritorio.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { stripProtectedFields, tenantIdOf } from 'src/common/tenant';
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

  private getTenantWhere(currentUser: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(currentUser) };
  }

  async findAll(
    currentUser: JwtPayload,
    empresaId?: number,
  ): Promise<EscritorioEntity[]> {
    const where: any = { ...this.getTenantWhere(currentUser) };
    if (empresaId) where.empresaId = empresaId;
    return this.repo.find({ where, order: { escritorio: 'ASC' } });
  }

  async findOne(
    id: number,
    currentUser: JwtPayload,
  ): Promise<EscritorioEntity> {
    const where: any = { id, ...this.getTenantWhere(currentUser) };
    const entity = await this.repo.findOne({ where });
    if (!entity) throw new NotFoundException('Escritório não encontrado');
    return entity;
  }

  /** Recusa um CNPJ que já é de outro escritório do mesmo cliente. */
  private async conferirCnpj(
    currentUser: JwtPayload,
    cnpj: string | null | undefined,
    ignorarId?: number,
  ) {
    await garantirCnpjUnico(
      this.repo,
      tenantIdOf(currentUser),
      cnpj,
      (e) => `o escritório ${e.escritorio}`,
      ignorarId,
    );
  }

  async create(
    body: Partial<EscritorioEntity>,
    currentUser: JwtPayload,
  ): Promise<EscritorioEntity> {
    if (precisaConferirCnpj(body.cnpj))
      await this.conferirCnpj(currentUser, body.cnpj);
    const tenantId = tenantIdOf(currentUser);
    const entity = this.repo.create({
      ...stripProtectedFields(body),
      tenantId,
    });
    return this.repo.save(entity);
  }

  async update(
    id: number,
    body: Partial<EscritorioEntity>,
    currentUser: JwtPayload,
  ): Promise<EscritorioEntity> {
    const entity = await this.findOne(id, currentUser);
    if (precisaConferirCnpj(body.cnpj, entity.cnpj))
      await this.conferirCnpj(currentUser, body.cnpj, id);
    Object.assign(entity, stripProtectedFields(body));
    return this.repo.save(entity);
  }

  async remove(id: number, currentUser: JwtPayload): Promise<void> {
    await this.findOne(id, currentUser);
    await this.repo.softDelete({ id, ...this.getTenantWhere(currentUser) });
  }
}
