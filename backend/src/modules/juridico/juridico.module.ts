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
import { ProcessoEntity } from './processos/processo.entity';
import { ProcessoParteEntity } from './processos/processo-parte.entity';
import { ProcessoAdvogadoEntity } from './processos/processo-advogado.entity';
import { ConfigCampoProcessoEntity } from './processos/config-campo.entity';
import { ProcessosService } from './processos/processos.service';
import { ProcessosController } from './processos/processos.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ForoEntity,
      PastaAutomaticaEntity,
      ProcessoEntity,
      ProcessoParteEntity,
      ProcessoAdvogadoEntity,
      ConfigCampoProcessoEntity,
    ]),
  ],
  controllers: [
    ForosController,
    PastasAutomaticasController,
    ProcessosController,
  ],
  providers: [ForosService, PastasAutomaticasService, ProcessosService],
  exports: [ForosService, PastasAutomaticasService, ProcessosService],
})
export class JuridicoModule {}
