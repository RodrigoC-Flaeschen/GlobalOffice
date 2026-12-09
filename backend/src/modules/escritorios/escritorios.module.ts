import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EscritorioEntity } from './entities/escritorio.entity';
import { EscritoriosService } from './escritorios.service';
import { EscritoriosController } from './escritorios.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EscritorioEntity])],
  controllers: [EscritoriosController],
  providers: [EscritoriosService],
  exports: [EscritoriosService, TypeOrmModule],
})
export class EscritoriosModule {}
