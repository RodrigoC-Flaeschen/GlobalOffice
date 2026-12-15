/*
 * EmpresasService — CRUD de empresas do cliente (cada cliente tem o próprio banco).
 * O método setPrincipal desmarca todas as empresas e marca a selecionada.
 * Soft delete via TypeORM softDelete (deleted_at).
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmpresaEntity } from './entities/empresa.entity';
import { CreateEmpresaDto } from './dto/create-empresa.dto';
import { stripProtectedFields } from 'src/common/tenant';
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
  async findAll(): Promise<EmpresaEntity[]> {
    return this.repo.find({
      where: {},
      order: { razaoSocial: 'ASC' },
    });
  }

  async findOne(id: number): Promise<EmpresaEntity> {
    const entity = await this.repo.findOne({
      where: { id },
    });
    if (!entity) throw new NotFoundException('Empresa não encontrada');
    return entity;
  }

  /** Recusa um CNPJ que já é de outra empresa do mesmo cliente. */
  private async conferirCnpj(
    cnpj: string | null | undefined,
    ignorarId?: number,
  ) {
    await garantirCnpjUnico(
      this.repo,
      cnpj,
      (e) => `a empresa ${e.razaoSocial}`,
      ignorarId,
    );
  }

  async create(
    dto: CreateEmpresaDto
  ): Promise<EmpresaEntity> {
    if (precisaConferirCnpj(dto.cnpj)) await this.conferirCnpj(dto.cnpj);
    const entity = this.repo.create({
      ...stripProtectedFields(dto),
    });
    return this.repo.save(entity);
  }

  async update(
    id: number,
    dto: CreateEmpresaDto
  ): Promise<EmpresaEntity> {
    const entity = await this.findOne(id);
    if (precisaConferirCnpj(dto.cnpj, entity.cnpj))
      await this.conferirCnpj(dto.cnpj, id);
    Object.assign(entity, stripProtectedFields(dto));
    return this.repo.save(entity);
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.repo.softDelete({ id });
  }

  async setPrincipal(id: number): Promise<EmpresaEntity> {
    // Desmarca todas as empresas
    await this.repo
      .createQueryBuilder()
      .update(EmpresaEntity)
      .set({ principal: false })
      .execute();
    // Marca a selecionada
    const entity = await this.findOne(id);
    entity.principal = true;
    return this.repo.save(entity);
  }
}
