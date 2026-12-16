/*
 * Módulo Jurídico. Toda rota exige o módulo "juridico" contratado.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ForoEntity } from './foros/foro.entity';
import { ForosService } from './foros/foros.service';
import { ForosController } from './foros/foros.controller';
import { PastaAutomaticaEntity } from './pastas-automaticas/pasta-automatica.entity';
import { PastasAutomaticasService } from './pastas-automaticas/pastas-automaticas.service';
import { PastasAutomaticasController } from './pastas-automaticas/pastas-automaticas.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ForoEntity, PastaAutomaticaEntity])],
  controllers: [ForosController, PastasAutomaticasController],
  providers: [ForosService, PastasAutomaticasService],
  exports: [ForosService, PastasAutomaticasService],
})
export class JuridicoModule {}
