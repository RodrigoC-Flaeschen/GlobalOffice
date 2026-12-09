/*
 * FinanceiroModule — agrupa todos os recursos do módulo Financeiro.
 * Registra as 6 entidades no TypeORM e expõe o controller/service.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReceitaEntity } from './entities/receita.entity';
import { ReceitaParcelaEntity } from './entities/receita-parcela.entity';
import { DespesaEntity } from './entities/despesa.entity';
import { DespesaParcelaEntity } from './entities/despesa-parcela.entity';
import { RascunhoEntity } from './entities/rascunho.entity';
import { ContratoFinanceiroEntity } from './entities/contrato-financeiro.entity';
import { FinanceiroService } from './financeiro.service';
import { FinanceiroController } from './financeiro.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ReceitaEntity,
      ReceitaParcelaEntity,
      DespesaEntity,
      DespesaParcelaEntity,
      RascunhoEntity,
      ContratoFinanceiroEntity,
    ]),
  ],
  controllers: [FinanceiroController],
  providers: [FinanceiroService],
  exports: [FinanceiroService, TypeOrmModule],
})
export class FinanceiroModule {}
