import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantModuleEntity } from './entities/tenant-module.entity';
import { TenantFeatureEntity } from './entities/tenant-feature.entity';
import { TenantModulesService } from './tenant-modules.service';
import { TenantModulesController } from './tenant-modules.controller';

@Module({
  imports: [TypeOrmModule.forFeature([TenantModuleEntity, TenantFeatureEntity])],
  controllers: [TenantModulesController],
  providers: [TenantModulesService],
  exports: [TenantModulesService, TypeOrmModule],
})
export class TenantModulesModule {}
