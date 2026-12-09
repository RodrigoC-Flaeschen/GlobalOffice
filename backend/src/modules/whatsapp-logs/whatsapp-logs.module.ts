import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WhatsappLogEntity } from './entities/whatsapp-log.entity';
import { WhatsappLogsService } from './whatsapp-logs.service';
import { WhatsappLogsController } from './whatsapp-logs.controller';

@Module({
  imports: [TypeOrmModule.forFeature([WhatsappLogEntity])],
  providers: [WhatsappLogsService],
  controllers: [WhatsappLogsController],
  exports: [WhatsappLogsService],
})
export class WhatsappLogsModule {}
