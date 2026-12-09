/*
 * FinanceiroModule — agrupa todos os recursos do módulo Financeiro.
 * Registra as 6 entidades no TypeORM e expõe o controller/service.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReceitaEntity } from './entities/receita.entity';
import { ReceitaParcelaEntity } from './entities/receita-parcela.entity';
import { ReceitaItemEntity } from './entities/receita-item.entity';
import { DespesaEntity } from './entities/despesa.entity';
import { DespesaParcelaEntity } from './entities/despesa-parcela.entity';
import { DespesaItemEntity } from './entities/despesa-item.entity';
import { RascunhoEntity } from './entities/rascunho.entity';
import { RascunhoItemEntity } from './entities/rascunho-item.entity';
import { RascunhoParcelaEntity } from './entities/rascunho-parcela.entity';
import { ContratoFinanceiroEntity } from './entities/contrato-financeiro.entity';
import { ConfigBoletoEntity } from './entities/config-boleto.entity';
import { BoletoEntity } from './entities/boleto.entity';
import { ModeloNotaEntity } from './entities/modelo-nota.entity';
import { ConfigComissaoEntity } from './entities/config-comissao.entity';
import { ExtratoBancarioEntity } from './entities/extrato-bancario.entity';
import { TituloCobrancaEntity } from './entities/titulo-cobranca.entity';
import { ConfigPropostaEntity } from './entities/config-proposta.entity';
import { PropostaEntity } from './entities/proposta.entity';
import { PropostaItemEntity } from './entities/proposta-item.entity';
import { FinanceiroService } from './financeiro.service';
import { FinanceiroController } from './financeiro.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ReceitaEntity,
      ReceitaParcelaEntity,
      ReceitaItemEntity,
      DespesaEntity,
      DespesaParcelaEntity,
      DespesaItemEntity,
      RascunhoEntity,
      RascunhoItemEntity,
      RascunhoParcelaEntity,
      ContratoFinanceiroEntity,
      ConfigBoletoEntity,
      BoletoEntity,
      ModeloNotaEntity,
      ConfigComissaoEntity,
      ExtratoBancarioEntity,
      TituloCobrancaEntity,
      ConfigPropostaEntity,
      PropostaEntity,
      PropostaItemEntity,
    ]),
  ],
  controllers: [FinanceiroController],
  providers: [FinanceiroService],
  exports: [FinanceiroService, TypeOrmModule],
})
export class FinanceiroModule {}
