import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, IsNull, Repository } from 'typeorm';
import { EstoqueMovimentacaoEntity } from './entities/estoque-movimentacao.entity';
import { stripProtectedFields } from 'src/common/tenant';

@Injectable()
export class EstoqueService {
  constructor(
    @InjectRepository(EstoqueMovimentacaoEntity)
    private readonly repo: Repository<EstoqueMovimentacaoEntity>,
  ) {}

  findAllMovimentacoes() {
    return this.repo.find({
      where: { deletedAt: IsNull() } as FindOptionsWhere<EstoqueMovimentacaoEntity>,
      order: { data: 'DESC', id: 'DESC' },
    });
  }

  async findOneMovimentacao(id: number) {
    const entity = await this.repo.findOne({
      where: { id, deletedAt: IsNull() } as FindOptionsWhere<EstoqueMovimentacaoEntity>,
    });
    if (!entity) throw new NotFoundException('Movimentação não encontrada');
    return entity;
  }

  createMovimentacao(body: Record<string, unknown>) {
    const entity = this.repo.create({
      ...(stripProtectedFields(body) as Partial<EstoqueMovimentacaoEntity>),
    });
    return this.repo.save(entity);
  }

  async updateMovimentacao(id: number, body: Record<string, unknown>) {
    const entity = await this.findOneMovimentacao(id);
    Object.assign(entity, stripProtectedFields(body));
    return this.repo.save(entity);
  }

  async removeMovimentacao(id: number): Promise<void> {
    await this.findOneMovimentacao(id);
    await this.repo.softDelete(id);
  }
}
