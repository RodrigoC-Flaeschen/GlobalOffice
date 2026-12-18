/*
 * Quadro societário das empresas do cliente (Cadastros > Empresas).
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmpresaSocioEntity } from './entities/empresa-socio.entity';
import { EmpresasService } from './empresas.service';
import { SocioDto } from './dto/socio.dto';
import { normalizarSocio } from './socios-regras';

@Injectable()
export class SociosService {
  constructor(
    @InjectRepository(EmpresaSocioEntity)
    private readonly repo: Repository<EmpresaSocioEntity>,
    private readonly empresas: EmpresasService,
  ) {}

  async listar(empresaId: number) {
    await this.empresas.findOne(empresaId);
    return this.repo.find({ where: { empresaId }, order: { nome: 'ASC' } });
  }

  async criar(empresaId: number, dto: SocioDto) {
    await this.empresas.findOne(empresaId);
    const dados = await this.validar(empresaId, dto);
    return this.repo.save(this.repo.create({ ...dados, empresaId }));
  }

  async alterar(empresaId: number, id: number, dto: SocioDto) {
    const socio = await this.socio(empresaId, id);
    Object.assign(socio, await this.validar(empresaId, dto, id));
    return this.repo.save(socio);
  }

  async remover(empresaId: number, id: number) {
    const socio = await this.socio(empresaId, id);
    await this.repo.softDelete(socio.id);
  }

  private async socio(empresaId: number, id: number) {
    const socio = await this.repo.findOne({ where: { id, empresaId } });
    if (!socio) throw new NotFoundException('Sócio não encontrado');
    return socio;
  }

  private async validar(empresaId: number, dto: SocioDto, id?: number) {
    const dados = normalizarSocio(dto);
    if (typeof dados === 'string') throw new BadRequestException(dados);
    if (dados.cpf) {
      const repetido = await this.repo.findOne({
        where: { empresaId, cpf: dados.cpf },
      });
      if (repetido && repetido.id !== id)
        throw new ConflictException(
          'Este CPF já está no quadro societário da empresa.',
        );
    }
    return dados;
  }
}
