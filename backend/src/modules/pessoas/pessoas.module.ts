import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PessoaEntity } from './entities/pessoa.entity';
import { PessoaGrupoEntity } from './entities/pessoa-grupo.entity';
import { PessoaDocumentoEntity } from './entities/pessoa-documento.entity';
import { PessoaContatoEntity } from './entities/pessoa-contato.entity';
import { ClienteContratoEntity } from './entities/cliente-contrato.entity';
import { ModuloExclusivoEntity } from './entities/modulo-exclusivo.entity';
import { TabelaItemEntity } from '../tabelas/entities/tabela-item.entity';
import { UserEntity } from '../users/entities/user.entity';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { PessoasService } from './pessoas.service';
import { PessoasController } from './pessoas.controller';
import { TenantsModule } from '../tenants/tenants.module';
import { TenantModulesModule } from '../tenant-modules/tenant-modules.module';

@Module({
  imports: [TypeOrmModule.forFeature([
    PessoaEntity, PessoaGrupoEntity, PessoaDocumentoEntity,
    PessoaContatoEntity, ClienteContratoEntity, ModuloExclusivoEntity,
    TabelaItemEntity, UserEntity, SmtpConfigEntity,
  ]), TenantsModule, TenantModulesModule],
  controllers: [PessoasController],
  providers: [PessoasService],
  exports: [PessoasService],
})
export class PessoasModule {}
