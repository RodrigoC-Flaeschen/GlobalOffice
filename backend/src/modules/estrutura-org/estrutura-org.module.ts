import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EstruturaOrgEntity } from './entities/estrutura-org.entity';
import { EscritorioEntity } from '../escritorios/entities/escritorio.entity';
import { UserEntity } from '../users/entities/user.entity';
import { EstruturaOrgService } from './estrutura-org.service';
import { EstruturaOrgController } from './estrutura-org.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EstruturaOrgEntity, EscritorioEntity, UserEntity])],
  controllers: [EstruturaOrgController],
  providers: [EstruturaOrgService],
  exports: [EstruturaOrgService],
})
export class EstruturaOrgModule {}
