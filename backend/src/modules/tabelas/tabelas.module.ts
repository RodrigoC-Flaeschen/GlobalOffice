import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TabelaItemEntity } from './entities/tabela-item.entity';
import { TabelasService } from './tabelas.service';
import { TabelasController } from './tabelas.controller';
import { TenantEntity } from '../tenants/entities/tenant.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TabelaItemEntity, TenantEntity])],
  controllers: [TabelasController],
  providers: [TabelasService],
  exports: [TabelasService],
})
export class TabelasModule {}
