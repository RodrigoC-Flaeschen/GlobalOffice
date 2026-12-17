import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { EventosEntity } from '../administrativo/entities/eventos.entity';
import {
  PontoAbonoEntity,
  PontoConfigEntity,
  PontoGradeEntity,
  PontoRegistroEntity,
} from './ponto.entity';
import { PontoService } from './ponto.service';
import { PontoController } from './ponto.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PontoGradeEntity,
      PontoConfigEntity,
      PontoRegistroEntity,
      PontoAbonoEntity,
      EventosEntity,
    ]),
    UsersModule,
  ],
  controllers: [PontoController],
  providers: [PontoService],
})
export class PontoModule {}
