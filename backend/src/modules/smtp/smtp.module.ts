import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmtpConfigEntity } from './entities/smtp-config.entity';
import { SmtpService } from './smtp.service';
import { SmtpController } from './smtp.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SmtpConfigEntity])],
  controllers: [SmtpController],
  providers: [SmtpService],
  exports: [SmtpService],
})
export class SmtpModule {}
