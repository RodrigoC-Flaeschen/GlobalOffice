import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SistemaConfigEntity } from './sistema-config.entity';
import { SistemaConfigService } from './sistema-config.service';
import { SistemaConfigController } from './sistema-config.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SistemaConfigEntity])],
  controllers: [SistemaConfigController],
  providers: [SistemaConfigService],
  exports: [SistemaConfigService],
})
export class SistemaConfigModule {}
