import { Module } from '@nestjs/common';
import { PainelGestorService } from './painel-gestor.service';
import { PainelGestorController } from './painel-gestor.controller';

@Module({
  controllers: [PainelGestorController],
  providers: [PainelGestorService],
})
export class PainelGestorModule {}
