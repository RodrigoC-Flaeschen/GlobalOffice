import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnidadeCobrancaEntity } from './entities/unidade-cobranca.entity';
import { UnidadeCobrancaContatoEntity } from './entities/unidade-cobranca-contato.entity';
import { RegistroCobrancaEntity } from './entities/registro-cobranca.entity';
import { CobrancaTarefaEntity } from './entities/cobranca-tarefa.entity';
import { CobrancaEntity } from './entities/cobranca.entity';
import { CobrancaHistoricoContatoEntity } from './entities/cobranca-historico-contato.entity';
import { CobrancaNegociacaoEntity } from './entities/cobranca-negociacao.entity';
import { CobrancaTextoNotificacaoEntity } from './entities/cobranca-texto-notificacao.entity';
import { IndiceCorrecaoEntity } from '../indices-correcao/entities/indice-correcao.entity';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { PessoaGrupoEntity } from '../pessoas/entities/pessoa-grupo.entity';
import { TabelaItemEntity } from '../tabelas/entities/tabela-item.entity';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { GestaoCobrancaController } from './gestao-cobranca.controller';
import { ImportacaoExcelController } from './importacao-excel.controller';
import { RegistrosCobrancaController } from './registros-cobranca.controller';
import { CobrancaClientesController } from './cobranca-clientes.controller';
import { CobrancaTarefasController } from './cobranca-tarefas.controller';
import { CobrancasController } from './cobrancas.controller';
import { CobrancaHistoricoContatosController } from './cobranca-historico-contatos.controller';
import { CobrancaNegociacoesController } from './cobranca-negociacoes.controller';
import { CobrancaTextosNotificacaoController } from './cobranca-textos-notificacao.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UnidadeCobrancaEntity,
      UnidadeCobrancaContatoEntity,
      RegistroCobrancaEntity,
      CobrancaTarefaEntity,
      CobrancaEntity,
      CobrancaHistoricoContatoEntity,
      CobrancaNegociacaoEntity,
      CobrancaTextoNotificacaoEntity,
      IndiceCorrecaoEntity,
      PessoaEntity,
      PessoaGrupoEntity,
      TabelaItemEntity,
    ]),
  ],
  controllers: [
    GestaoCobrancaController,
    ImportacaoExcelController,
    RegistrosCobrancaController,
    CobrancaClientesController,
    CobrancaTarefasController,
    CobrancasController,
    CobrancaHistoricoContatosController,
    CobrancaNegociacoesController,
    CobrancaTextosNotificacaoController,
  ],
  providers: [GestaoCobrancaService],
  exports: [GestaoCobrancaService],
})
export class GestaoCobrancaModule {}
