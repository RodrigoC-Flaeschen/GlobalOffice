import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IaConfigEntity } from './entities/ia-config.entity';
import { IaConfigService } from './ia-config.service';
import { IaConfigController } from './ia-config.controller';
import { IaPerguntasService } from './ia-perguntas.service';

@Module({
  imports: [TypeOrmModule.forFeature([IaConfigEntity])],
  controllers: [IaConfigController],
  providers: [IaConfigService, IaPerguntasService],
  exports: [IaConfigService, IaPerguntasService],
})
export class IaConfigModule {}
