/*
 * CadastrosModule — agrupa todos os recursos do módulo Cadastros.
 * Registra as 9 entidades no TypeORM e expõe o controller/service.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdvogadoEntity } from './entities/advogado.entity';
import { AdvogadoContrarioEntity } from './entities/advogado-contrario.entity';
import { ImpostoEntity } from './entities/imposto.entity';
import { ProdutoEntity } from './entities/produto.entity';
import { ServicoEntity } from './entities/servico.entity';
import { TaxaEntity } from './entities/taxa.entity';
import { ContaFinanceiraEntity } from './entities/conta-financeira.entity';
import { FormaPagamentoEntity } from './entities/forma-pagamento.entity';
import { PlanoContaEntity } from './entities/plano-conta.entity';
import { GrupoEconomicoIntegranteEntity } from './entities/grupo-economico-integrante.entity';
import { EstruturaDreEntity } from './entities/estrutura-dre.entity';
import { CadastrosService } from './cadastros.service';
import { CadastrosController } from './cadastros.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AdvogadoEntity,
      AdvogadoContrarioEntity,
      ImpostoEntity,
      ProdutoEntity,
      ServicoEntity,
      TaxaEntity,
      ContaFinanceiraEntity,
      FormaPagamentoEntity,
      PlanoContaEntity,
      GrupoEconomicoIntegranteEntity,
      EstruturaDreEntity,
    ]),
  ],
  controllers: [CadastrosController],
  providers: [CadastrosService],
  exports: [CadastrosService, TypeOrmModule],
})
export class CadastrosModule {}
