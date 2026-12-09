import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, IsNull, Repository } from 'typeorm';
import { EstoqueMovimentacaoEntity } from './entities/estoque-movimentacao.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { tenantIdOf, stripProtectedFields } from 'src/common/tenant';

@Injectable()
export class EstoqueService {
  constructor(
    @InjectRepository(EstoqueMovimentacaoEntity)
    private readonly repo: Repository<EstoqueMovimentacaoEntity>,
  ) {}

  findAllMovimentacoes(user: JwtPayload) {
    return this.repo.find({
      where: { tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<EstoqueMovimentacaoEntity>,
      order: { data: 'DESC', id: 'DESC' },
    });
  }

  async findOneMovimentacao(id: number, user: JwtPayload) {
    const entity = await this.repo.findOne({
      where: { id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<EstoqueMovimentacaoEntity>,
    });
    if (!entity) throw new NotFoundException('Movimentação não encontrada');
    return entity;
  }

  createMovimentacao(body: Record<string, unknown>, user: JwtPayload) {
    const entity = this.repo.create({
      ...(stripProtectedFields(body) as Partial<EstoqueMovimentacaoEntity>),
      tenantId: tenantIdOf(user),
    });
    return this.repo.save(entity);
  }

  async updateMovimentacao(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const entity = await this.findOneMovimentacao(id, user);
    Object.assign(entity, stripProtectedFields(body));
    return this.repo.save(entity);
  }

  async removeMovimentacao(id: number, user: JwtPayload): Promise<void> {
    await this.findOneMovimentacao(id, user);
    await this.repo.softDelete(id);
  }
}
