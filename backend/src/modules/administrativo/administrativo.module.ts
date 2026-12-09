/*
 * AdministrativoModule — agrupa todos os recursos do módulo Administrativo.
 * Registra as 11 entidades no TypeORM e expõe o serviço para outros módulos.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AgendasAtendimentoEntity } from './entities/agendas-atendimento.entity';
import { AgendaGeralEntity } from './entities/agenda-geral.entity';
import { EventosEntity } from './entities/eventos.entity';
import { AtendimentosEntity } from './entities/atendimentos.entity';
import { BancoHorasEntity } from './entities/banco-horas.entity';
import { CronometrosEntity } from './entities/cronometros.entity';
import { TarefasEntity } from './entities/tarefas.entity';
import { FluxosTarefasEntity } from './entities/fluxos-tarefas.entity';
import { DocumentosDigitalizadosEntity } from './entities/documentos-digitalizados.entity';
import { DocumentosTemplatesEntity } from './entities/documentos-templates.entity';
import { DocumentosRegistradosEntity } from './entities/documentos-registrados.entity';
import { ConfiguracoesFolhaEntity } from './entities/configuracoes-folha.entity';
import { TarefasOcorrenciasEntity } from './entities/tarefas-ocorrencias.entity';
import { TarefasDocumentosEntity } from './entities/tarefas-documentos.entity';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { PessoaDocumentoEntity } from '../pessoas/entities/pessoa-documento.entity';
import { UserEntity } from '../users/entities/user.entity';
import { WhatsappConfigModule } from '../whatsapp-config/whatsapp-config.module';

import { AdministrativoService } from './administrativo.service';
import { AdministrativoController } from './administrativo.controller';

@Module({
  imports: [
    WhatsappConfigModule,
    TypeOrmModule.forFeature([
      AgendasAtendimentoEntity,
      AgendaGeralEntity,
      EventosEntity,
      AtendimentosEntity,
      BancoHorasEntity,
      CronometrosEntity,
      TarefasEntity,
      FluxosTarefasEntity,
      DocumentosDigitalizadosEntity,
      DocumentosTemplatesEntity,
      DocumentosRegistradosEntity,
      ConfiguracoesFolhaEntity,
      TarefasOcorrenciasEntity,
      TarefasDocumentosEntity,
      SmtpConfigEntity,
      PessoaEntity,
      PessoaDocumentoEntity,
      UserEntity,
    ]),
  ],
  controllers: [AdministrativoController],
  providers: [AdministrativoService],
  exports: [AdministrativoService, TypeOrmModule],
})
export class AdministrativoModule {}
