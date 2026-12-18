/*
 * Configurar ASAAS: cadastro dos planos de cobrança por módulo e modalidade, ligados a
 * um serviço do cadastro. Só o cadastro; a comunicação com a ASAAS vem depois.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlanoAsaasEntity } from '../entities/plano-asaas.entity';
import { PlanoAsaasDto } from './planos-asaas.dto';

export interface PlanoAsaasLinha {
  id: number;
  modulo: string;
  modalidade: string;
  servicoId: number | null;
  servicoDescricao: string | null;
  servicoValor: string | null;
  descricaoComercial: string | null;
  ativo: boolean;
}

@Injectable()
export class PlanosAsaasService {
  constructor(
    @InjectRepository(PlanoAsaasEntity)
    private readonly repo: Repository<PlanoAsaasEntity>,
  ) {}

  listar(): Promise<PlanoAsaasLinha[]> {
    return this.repo.query(
      `SELECT p.id, p.modulo, p.modalidade, p.servico_id AS "servicoId",
              s.descricao AS "servicoDescricao", s.valor AS "servicoValor",
              p.descricao_comercial AS "descricaoComercial", p.ativo
         FROM fin_planos_asaas p
         LEFT JOIN servicos s ON s.id = p.servico_id
        WHERE p.deleted_at IS NULL
        ORDER BY p.modulo, p.modalidade`,
    );
  }

  async criar(dto: PlanoAsaasDto) {
    await this.validar(dto);
    return this.repo.save(this.repo.create(this.campos(dto)));
  }

  async alterar(id: number, dto: PlanoAsaasDto) {
    const item = await this.repo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Plano não encontrado');
    await this.validar(dto, id);
    Object.assign(item, this.campos(dto));
    return this.repo.save(item);
  }

  async remover(id: number) {
    const r = await this.repo.softDelete(id);
    if (!r.affected) throw new NotFoundException('Plano não encontrado');
  }

  private campos(dto: PlanoAsaasDto): Partial<PlanoAsaasEntity> {
    return {
      modulo: dto.modulo,
      modalidade: dto.modalidade,
      servicoId: dto.servicoId ?? null,
      descricaoComercial: dto.descricaoComercial?.trim() || null,
      ativo: dto.ativo ?? true,
    };
  }

  private async validar(dto: PlanoAsaasDto, id?: number) {
    const repetido = await this.repo.findOne({
      where: { modulo: dto.modulo, modalidade: dto.modalidade },
    });
    if (repetido && repetido.id !== id) {
      throw new ConflictException(
        'Já existe um plano para este módulo e modalidade.',
      );
    }
    if (dto.servicoId) {
      const [{ existe }]: { existe: boolean }[] = await this.repo.query(
        `SELECT EXISTS (SELECT 1 FROM servicos WHERE id = $1) AS existe`,
        [dto.servicoId],
      );
      if (!existe) throw new BadRequestException('Serviço não encontrado.');
    }
  }
}
