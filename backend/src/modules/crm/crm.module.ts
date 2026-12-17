import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../users/entities/user.entity';
import { PessoasModule } from '../pessoas/pessoas.module';
import { WhatsappConfigModule } from '../whatsapp-config/whatsapp-config.module';
import { SmtpModule } from '../smtp/smtp.module';
import {
  CrmContatoEntity,
  CrmEstagioEntity,
  CrmLeadEntity,
  CrmMensagemEntity,
} from './crm.entity';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CrmLeadEntity,
      CrmEstagioEntity,
      CrmContatoEntity,
      CrmMensagemEntity,
      UserEntity,
    ]),
    PessoasModule,
    WhatsappConfigModule,
    SmtpModule,
  ],
  controllers: [CrmController],
  providers: [CrmService],
})
export class CrmModule {}
