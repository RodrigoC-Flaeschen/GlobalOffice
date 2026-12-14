/*
 * TenantsService — CRUD of tenants for master admin.
 */
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { TenantEntity } from './entities/tenant.entity';
import { TenantModuleEntity, ModuleCode } from '../tenant-modules/entities/tenant-module.entity';
import { UserEntity, UserType } from '../users/entities/user.entity';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { TenantContext, TenantDatabaseService } from 'src/common/tenant';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(TenantEntity)
    private readonly repo: Repository<TenantEntity>,
    @InjectRepository(TenantModuleEntity)
    private readonly moduleRepo: Repository<TenantModuleEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly tenantDatabases: TenantDatabaseService,
  ) {}

  async create(dto: CreateTenantDto) {
    const existing = await this.repo.findOne({ where: { cnpj: dto.cnpj } });
    if (existing) throw new ConflictException('CNPJ/CPF já cadastrado');

    const { modules, ...tenantData } = dto;
    const tenant = this.repo.create(tenantData);
    const saved = await this.repo.save(tenant);

    if (modules && modules.length > 0) {
      await this.moduleRepo.upsert(
        modules.map((m) => ({
          tenantId: saved.id,
          moduleCode: m.code as ModuleCode,
          isActive: true,
          config: m.maxProcessos ? { maxProcessos: m.maxProcessos } : null,
        })),
        ['tenantId', 'moduleCode'],
      );
    }

    // Cada cliente tem o próprio banco de dados: cria o banco com a estrutura completa e
    // copia o cadastro e os módulos contratados.
    await this.tenantDatabases.ensureDatabase(saved.id);

    // Cria usuário padrão Gerente para o primeiro acesso do cliente (no banco do cliente)
    const senhaHash = await bcrypt.hash('123456', 10);
    const gerenteUser = this.userRepo.create({
      tenantId: saved.id,
      nome: 'Gerente',
      login: 'gerente',
      senhaHash,
      tipo: UserType.GERENTE,
      isController: true,
      isActive: true,
      trocarSenha: true,
    });
    await TenantContext.runInTenant(saved.id, () => this.userRepo.save(gerenteUser));

    return saved;
  }

  async findAll(pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const [data, total] = await this.repo.findAndCount({
      relations: ['modules'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string) {
    const tenant = await this.repo.findOne({ where: { id }, relations: ['modules'] });
    if (!tenant) throw new NotFoundException('Cliente não encontrado');
    return tenant;
  }

  async update(id: string, dto: UpdateTenantDto) {
    const { modules, ...tenantData } = dto as UpdateTenantDto & { modules?: { code: string; maxProcessos?: number }[] };
    const tenant = await this.findOne(id);
    Object.assign(tenant, tenantData);
    const saved = await this.repo.save(tenant);

    if (modules !== undefined) {
      const activeModules = modules.filter((m) => m.code);
      if (activeModules.length > 0) {
        await this.moduleRepo.upsert(
          activeModules.map((m) => ({
            tenantId: saved.id,
            moduleCode: m.code as ModuleCode,
            isActive: true,
            config: m.maxProcessos ? { maxProcessos: m.maxProcessos } : null,
          })),
          ['tenantId', 'moduleCode'],
        );
        // deactivate modules not in the new list
        const activeCodes = activeModules.map((m) => m.code);
        await this.moduleRepo
          .createQueryBuilder()
          .update()
          .set({ isActive: false })
          .where('tenant_id = :id AND module_code NOT IN (:...codes)', { id: saved.id, codes: activeCodes })
          .execute();
      } else {
        // no modules selected — deactivate all
        await this.moduleRepo
          .createQueryBuilder()
          .update()
          .set({ isActive: false })
          .where('tenant_id = :id', { id: saved.id })
          .execute();
      }
    }

    await this.tenantDatabases.syncMirror(saved.id);
    return this.findOne(saved.id);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.repo.softDelete(id);
  }

  async getStats(currentUser: JwtPayload) {
    const total = await this.repo.count();
    const ativos = await this.repo.count({ where: { status: 'ativo' as any } });
    const tenantFilter = currentUser.tenantId ? { tenantId: currentUser.tenantId } : {};
    const totalUsers = await this.userRepo.count({ where: { isActive: true, ...tenantFilter } });
    const gerentes = await this.userRepo.count({ where: { isActive: true, tipo: UserType.GERENTE, ...tenantFilter } });
    const operadores = await this.userRepo.count({ where: { isActive: true, tipo: UserType.OPERADOR, ...tenantFilter } });
    return { total, ativos, totalUsers, gerentes, operadores };
  }
}
