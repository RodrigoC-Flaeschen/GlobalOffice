import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { WhatsappConfigEntity } from './entities/whatsapp-config.entity';
import { WhatsappConfigService } from './whatsapp-config.service';
import { WhatsappConfigController } from './whatsapp-config.controller';
import { WhatsappLogsModule } from '../whatsapp-logs/whatsapp-logs.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([WhatsappConfigEntity]),
    MulterModule.register({ limits: { fileSize: 20 * 1024 * 1024 } }),
    WhatsappLogsModule,
  ],
  providers: [WhatsappConfigService],
  controllers: [WhatsappConfigController],
  exports: [WhatsappConfigService],
})
export class WhatsappConfigModule {}
