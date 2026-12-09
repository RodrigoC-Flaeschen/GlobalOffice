/*
 * EstruturaOrgService — CRUD de estrutura organizacional (setores).
 * Enriquece os registros com escritorioNome e coordenadorNome
 * via consultas separadas para evitar JOINs complexos entre módulos.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { EstruturaOrgEntity } from './entities/estrutura-org.entity';
import { EscritorioEntity } from '../escritorios/entities/escritorio.entity';
import { UserEntity } from '../users/entities/user.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { stripProtectedFields, tenantIdOf } from 'src/common/tenant';

@Injectable()
export class EstruturaOrgService {
  constructor(
    @InjectRepository(EstruturaOrgEntity)
    private readonly repo: Repository<EstruturaOrgEntity>,
    @InjectRepository(EscritorioEntity)
    private readonly escritorioRepo: Repository<EscritorioEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  private getTenantWhere(currentUser: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(currentUser) };
  }

  async findAll(currentUser: JwtPayload, empresaId?: number, escritorioId?: number): Promise<any[]> {
    const where: any = { ...this.getTenantWhere(currentUser) };
    if (empresaId) where.empresaId = empresaId;
    if (escritorioId) where.escritorioId = escritorioId;
    const setores = await this.repo.find({ where, order: { setor: 'ASC' } });

    if (setores.length === 0) return [];

    // Carrega nomes dos escritórios referenciados
    const escritorioIds = [...new Set(setores.map((s) => s.escritorioId).filter(Boolean))] as number[];
    const escritorioMap = new Map<number, string>();
    if (escritorioIds.length > 0) {
      const escritorios = await this.escritorioRepo.find({ where: { id: In(escritorioIds), ...this.getTenantWhere(currentUser) } });
      for (const e of escritorios) {
        escritorioMap.set(e.id, e.escritorio);
      }
    }

    // Carrega nomes dos coordenadores referenciados
    const coordenadorIds = [...new Set(setores.map((s) => s.coordenadorId).filter(Boolean))] as string[];
    const coordenadorMap = new Map<string, string>();
    if (coordenadorIds.length > 0) {
      const users = await this.userRepo.find({ where: { id: In(coordenadorIds), ...this.getTenantWhere(currentUser) } });
      for (const u of users) {
        coordenadorMap.set(u.id, (u as any).nome || u.login);
      }
    }

    return setores.map((s) => ({
      ...s,
      escritorioNome: s.escritorioId ? (escritorioMap.get(s.escritorioId) ?? null) : null,
      coordenadorNome: s.coordenadorId ? (coordenadorMap.get(s.coordenadorId) ?? null) : null,
    }));
  }

  async findOne(id: number, currentUser: JwtPayload): Promise<EstruturaOrgEntity> {
    const where: any = { id, ...this.getTenantWhere(currentUser) };
    const entity = await this.repo.findOne({ where });
    if (!entity) throw new NotFoundException('Setor não encontrado');
    return entity;
  }

  async create(body: Partial<EstruturaOrgEntity>, currentUser: JwtPayload): Promise<EstruturaOrgEntity> {
    const tenantId = tenantIdOf(currentUser);
    const payload: Partial<EstruturaOrgEntity> = {
      ...stripProtectedFields(body),
      tenantId,
      empresaId: body.empresaId ? Number(body.empresaId) : null,
      escritorioId: body.escritorioId ? Number(body.escritorioId) : null,
      coordenadorId: body.coordenadorId ? String(body.coordenadorId) : null,
    };
    const entity = this.repo.create(payload);
    return this.repo.save(entity);
  }

  async update(id: number, body: Partial<EstruturaOrgEntity>, currentUser: JwtPayload): Promise<EstruturaOrgEntity> {
    const entity = await this.findOne(id, currentUser);
    const payload: Partial<EstruturaOrgEntity> = {
      ...stripProtectedFields(body),
      escritorioId: body.escritorioId !== undefined ? (body.escritorioId ? Number(body.escritorioId) : null) : entity.escritorioId,
      coordenadorId: body.coordenadorId !== undefined ? (body.coordenadorId ? String(body.coordenadorId) : null) : entity.coordenadorId,
    };
    Object.assign(entity, payload);
    return this.repo.save(entity);
  }

  async remove(id: number, currentUser: JwtPayload): Promise<void> {
    await this.findOne(id, currentUser);
    await this.repo.softDelete({ id, ...this.getTenantWhere(currentUser) });
  }
}
