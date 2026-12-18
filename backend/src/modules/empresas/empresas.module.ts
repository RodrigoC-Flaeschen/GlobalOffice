import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmpresaEntity } from './entities/empresa.entity';
import { EmpresaSocioEntity } from './entities/empresa-socio.entity';
import { EmpresasService } from './empresas.service';
import { EmpresasController } from './empresas.controller';
import { SociosService } from './socios.service';
import { SociosController } from './socios.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EmpresaEntity, EmpresaSocioEntity])],
  controllers: [EmpresasController, SociosController],
  providers: [EmpresasService, SociosService],
  exports: [EmpresasService],
})
export class EmpresasModule {}
