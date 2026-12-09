/*
 * TenantModulesService — manages which modules and features are active for each tenant.
 * Uses upsert to avoid N+1 queries when updating all modules for a tenant.
 */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TenantModuleEntity, ModuleCode } from './entities/tenant-module.entity';
import { TenantFeatureEntity } from './entities/tenant-feature.entity';
import { UpdateTenantModulesDto } from './dto/update-tenant-modules.dto';
import { UpdateTenantFeaturesDto } from './dto/update-tenant-features.dto';

@Injectable()
export class TenantModulesService {
  constructor(
    @InjectRepository(TenantModuleEntity)
    private readonly moduleRepo: Repository<TenantModuleEntity>,
    @InjectRepository(TenantFeatureEntity)
    private readonly featureRepo: Repository<TenantFeatureEntity>,
  ) {}

  async getModules(tenantId: string) {
    return this.moduleRepo.find({ where: { tenantId }, order: { moduleCode: 'ASC' } });
  }

  async updateModules(tenantId: string, dto: UpdateTenantModulesDto) {
    const allCodes = Object.values(ModuleCode);

    // Use upsert to avoid N+1 queries (one query instead of N findOne + N save)
    await this.moduleRepo.upsert(
      allCodes.map((code) => ({
        tenantId,
        moduleCode: code,
        isActive: dto.activeModules.includes(code),
      })),
      ['tenantId', 'moduleCode'],
    );

    return this.getModules(tenantId);
  }

  async getFeatures(tenantId: string) {
    return this.featureRepo.find({ where: { tenantId }, order: { moduleCode: 'ASC' } });
  }

  async updateFeatures(tenantId: string, dto: UpdateTenantFeaturesDto) {
    if (dto.features.length === 0) return this.getFeatures(tenantId);

    // Use upsert to avoid N+1 queries
    await this.featureRepo.upsert(
      dto.features.map((f) => ({
        tenantId,
        moduleCode: f.moduleCode,
        featureKey: f.featureKey,
        isActive: f.isActive,
      })),
      ['tenantId', 'moduleCode', 'featureKey'],
    );

    return this.getFeatures(tenantId);
  }

  async getEnabledModules(tenantId: string): Promise<string[]> {
    const modules = await this.moduleRepo.find({ where: { tenantId, isActive: true } });
    return modules.map((m) => m.moduleCode);
  }

  /**
   * Checks if a specific module is active for the given tenant.
   * Used by ModuleGuard to enforce module-level access control.
   */
  async tenantHasModule(tenantId: string, moduleCode: string): Promise<boolean> {
    return this.tenantHasAnyModule(tenantId, [moduleCode]);
  }

  /** true se o tenant tiver pelo menos um dos módulos informados ativo. */
  async tenantHasAnyModule(tenantId: string, moduleCodes: string[]): Promise<boolean> {
    const valid = moduleCodes.filter((c) => (Object.values(ModuleCode) as string[]).includes(c));
    if (!tenantId || valid.length === 0) return false;
    const count = await this.moduleRepo.count({
      where: { tenantId, moduleCode: In(valid as ModuleCode[]), isActive: true },
    });
    return count > 0;
  }
}
