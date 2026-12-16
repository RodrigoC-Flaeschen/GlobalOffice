/*
 * PrepostosService — cadastro de prepostos (quem representa o cliente na audiência).
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Not, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { PrepostoEntity } from './preposto.entity';
import { cpfValido } from './cpf';
import {
  ListarPrepostosDto,
  PrepostoDto,
  UpdatePrepostoDto,
} from './dto/preposto.dto';

@Injectable()
export class PrepostosService {
  constructor(
    @InjectRepository(PrepostoEntity)
    private readonly repo: Repository<PrepostoEntity>,
  ) {}

  async listar(f: ListarPrepostosDto) {
    const { page = 1, limit = 20 } = f;
    const qb = this.repo.createQueryBuilder('x');
    const busca = f.busca?.trim();
    if (busca) {
      const digitos = busca.replace(/\D/g, '');
      qb.andWhere(
        new Brackets((w) => {
          w.where('x.nome ILIKE :b').orWhere('x.email ILIKE :b');
          if (digitos) w.orWhere('x.cpf LIKE :d');
        }),
        { b: `%${busca.replace(/[\\%_]/g, '\\$&')}%`, d: `%${digitos}%` },
      );
    }
    // A coluna vem de uma lista fechada (ORDENS_PREPOSTO), validada no DTO.
    const ordem = f.ordem ?? 'nome';
    const direcao = f.direcao === 'desc' ? 'DESC' : 'ASC';
    const [data, total] = await qb
      .orderBy(`x.${ordem}`, direcao, 'NULLS LAST')
      .addOrderBy('x.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async buscar(id: number): Promise<PrepostoEntity> {
    const p = await this.repo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Preposto não encontrado');
    return p;
  }

  async criar(dto: PrepostoDto): Promise<PrepostoEntity> {
    const dados = stripProtectedFields(dto);
    await this.conferirCpf(dados.cpf);
    return this.gravar(this.repo.create(dados));
  }

  async atualizar(id: number, dto: UpdatePrepostoDto): Promise<PrepostoEntity> {
    const p = await this.buscar(id);
    const dados = stripProtectedFields(dto);
    if (dados.cpf !== undefined) await this.conferirCpf(dados.cpf, id);
    Object.assign(p, dados);
    return this.gravar(p);
  }

  /** Dois cadastros ao mesmo tempo com o mesmo CPF: o índice único do banco barra. */
  private async gravar(p: PrepostoEntity) {
    try {
      return await this.repo.save(p);
    } catch (e) {
      if ((e as { code?: string }).code === '23505')
        throw new ConflictException('Este CPF já está cadastrado.');
      throw e;
    }
  }

  async remover(id: number): Promise<void> {
    await this.buscar(id);
    await this.repo.softDelete({ id });
  }

  /** CPF com dígito certo e sem repetir entre os prepostos ativos. */
  private async conferirCpf(
    cpf: string | null | undefined,
    ignorarId?: number,
  ) {
    if (!cpf) return;
    if (!cpfValido(cpf)) throw new BadRequestException('CPF inválido.');
    const outro = await this.repo.findOne({
      where: { cpf, ...(ignorarId ? { id: Not(ignorarId) } : {}) },
      select: { id: true, nome: true },
    });
    if (outro)
      throw new ConflictException(
        `Este CPF já está cadastrado para o preposto ${outro.nome}.`,
      );
  }
}
