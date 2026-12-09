import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IndiceCorrecaoEntity } from './entities/indice-correcao.entity';
import { IndicesCorrecaoService } from './indices-correcao.service';
import { IndicesCorrecaoController } from './indices-correcao.controller';

@Module({
  imports: [TypeOrmModule.forFeature([IndiceCorrecaoEntity])],
  providers: [IndicesCorrecaoService],
  controllers: [IndicesCorrecaoController],
  exports: [IndicesCorrecaoService],
})
export class IndicesCorrecaoModule {}
