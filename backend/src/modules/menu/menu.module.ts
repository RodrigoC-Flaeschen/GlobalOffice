import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MenuController } from './menu.controller';
import { MenuService } from './menu.service';
import { TenantModuleEntity } from '../tenant-modules/entities/tenant-module.entity';
import { TenantFeatureEntity } from '../tenant-modules/entities/tenant-feature.entity';
import { PermissionEntity } from '../users/entities/permission.entity';
import { UserEntity } from '../users/entities/user.entity';
import { SistemaConfigModule } from '../sistema-config/sistema-config.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TenantModuleEntity, TenantFeatureEntity, PermissionEntity, UserEntity]),
    SistemaConfigModule,
  ],
  controllers: [MenuController],
  providers: [MenuService],
})
export class MenuModule {}
