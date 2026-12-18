import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IaConfigModule } from '../ia-config/ia-config.module';
import { AjudaPerguntaEntity } from './ajuda-pergunta.entity';
import { AjudaService } from './ajuda.service';
import { AjudaController } from './ajuda.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AjudaPerguntaEntity]), IaConfigModule],
  controllers: [AjudaController],
  providers: [AjudaService],
})
export class AjudaModule {}
