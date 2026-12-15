/*
 * EmpresasService — CRUD de empresas com suporte a multi-tenant.
 * Todas as operações são filtradas por tenant_id do JWT.
 * O método setPrincipal desmarca todas as empresas do tenant e marca a selecionada.
 * Soft delete via TypeORM softDelete (deleted_at).
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmpresaEntity } from './entities/empresa.entity';
import { CreateEmpresaDto } from './dto/create-empresa.dto';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { stripProtectedFields, tenantIdOf } from 'src/common/tenant';
import {
  garantirCnpjUnico,
  precisaConferirCnpj,
} from 'src/common/documento/cnpj-unico';

@Injectable()
export class EmpresasService {
  constructor(
    @InjectRepository(EmpresaEntity)
    private readonly repo: Repository<EmpresaEntity>,
  ) {}

  // Antes retornava '' quando o usuário não tinha tenant; agora lança 403.
  private tenantId(user: JwtPayload): string {
    return tenantIdOf(user);
  }

  async findAll(user: JwtPayload): Promise<EmpresaEntity[]> {
    return this.repo.find({
      where: { tenantId: this.tenantId(user) },
      order: { razaoSocial: 'ASC' },
    });
  }

  async findOne(id: number, user: JwtPayload): Promise<EmpresaEntity> {
    const entity = await this.repo.findOne({
      where: { id, tenantId: this.tenantId(user) },
    });
    if (!entity) throw new NotFoundException('Empresa não encontrada');
    return entity;
  }

  /** Recusa um CNPJ que já é de outra empresa do mesmo cliente. */
  private async conferirCnpj(
    user: JwtPayload,
    cnpj: string | null | undefined,
    ignorarId?: number,
  ) {
    await garantirCnpjUnico(
      this.repo,
      this.tenantId(user),
      cnpj,
      (e) => `a empresa ${e.razaoSocial}`,
      ignorarId,
    );
  }

  async create(
    dto: CreateEmpresaDto,
    user: JwtPayload,
  ): Promise<EmpresaEntity> {
    if (precisaConferirCnpj(dto.cnpj)) await this.conferirCnpj(user, dto.cnpj);
    const entity = this.repo.create({
      ...stripProtectedFields(dto),
      tenantId: this.tenantId(user),
    });
    return this.repo.save(entity);
  }

  async update(
    id: number,
    dto: CreateEmpresaDto,
    user: JwtPayload,
  ): Promise<EmpresaEntity> {
    const entity = await this.findOne(id, user);
    if (precisaConferirCnpj(dto.cnpj, entity.cnpj))
      await this.conferirCnpj(user, dto.cnpj, id);
    Object.assign(entity, stripProtectedFields(dto));
    return this.repo.save(entity);
  }

  async remove(id: number, user: JwtPayload): Promise<void> {
    await this.findOne(id, user);
    await this.repo.softDelete({ id, tenantId: this.tenantId(user) });
  }

  async setPrincipal(id: number, user: JwtPayload): Promise<EmpresaEntity> {
    const tid = this.tenantId(user);
    // Desmarca todas do tenant
    await this.repo
      .createQueryBuilder()
      .update(EmpresaEntity)
      .set({ principal: false })
      .where('tenant_id = :tid', { tid })
      .execute();
    // Marca a selecionada
    const entity = await this.findOne(id, user);
    entity.principal = true;
    return this.repo.save(entity);
  }
}
