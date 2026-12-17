import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../users/entities/user.entity';
import { PessoasModule } from '../pessoas/pessoas.module';
import { WhatsappConfigModule } from '../whatsapp-config/whatsapp-config.module';
import { SmtpModule } from '../smtp/smtp.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { TenantModulesModule } from '../tenant-modules/tenant-modules.module';
import {
  CrmConfigEntity,
  CrmContatoEntity,
  CrmEstagioEntity,
  CrmLeadEntity,
  CrmMensagemEntity,
} from './crm.entity';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';
import {
  CrmEntradaController,
  CrmRedesController,
} from './crm-redes.controller';
import { CrmRedesService } from './crm-redes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CrmLeadEntity,
      CrmConfigEntity,
      CrmEstagioEntity,
      CrmContatoEntity,
      CrmMensagemEntity,
      UserEntity,
    ]),
    PessoasModule,
    WhatsappConfigModule,
    SmtpModule,
    TenantModulesModule,
    NotificacoesModule,
  ],
  controllers: [CrmController, CrmRedesController, CrmEntradaController],
  providers: [CrmService, CrmRedesService],
})
export class CrmModule {}
