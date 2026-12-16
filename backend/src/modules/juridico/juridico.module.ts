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
import { AndamentoEntity } from './andamentos/andamento.entity';
import { AndamentosService } from './andamentos/andamentos.service';
import { AndamentosController } from './andamentos/andamentos.controller';
import { PrazoEntity } from './prazos/prazo.entity';
import { PrazosService } from './prazos/prazos.service';
import { PrazosController } from './prazos/prazos.controller';
import { AvisosJuridicoService } from './avisos.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ForoEntity,
      PastaAutomaticaEntity,
      ProcessoEntity,
      ProcessoParteEntity,
      ProcessoAdvogadoEntity,
      ConfigCampoProcessoEntity,
      AndamentoEntity,
      PrazoEntity,
    ]),
    AuthModule,
  ],
  controllers: [
    ForosController,
    PastasAutomaticasController,
    ProcessosController,
    AndamentosController,
    PrazosController,
  ],
  providers: [
    ForosService,
    PastasAutomaticasService,
    ProcessosService,
    AvisosJuridicoService,
    AndamentosService,
    PrazosService,
  ],
  exports: [
    ForosService,
    PastasAutomaticasService,
    ProcessosService,
    PrazosService,
  ],
})
export class JuridicoModule {}
