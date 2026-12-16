/*
 * Módulo Jurídico. Toda rota exige o módulo "juridico" contratado.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ForoEntity } from './foros/foro.entity';
import { ForosService } from './foros/foros.service';
import { ForosController } from './foros/foros.controller';
import { PastaAutomaticaEntity } from './pastas-automaticas/pasta-automatica.entity';
import { PastasAutomaticasService } from './pastas-automaticas/pastas-automaticas.service';
import { PastasAutomaticasController } from './pastas-automaticas/pastas-automaticas.controller';
import { ProcessoEntity } from './processos/processo.entity';
import { ProcessoParteEntity } from './processos/processo-parte.entity';
import { ProcessoAdvogadoEntity } from './processos/processo-advogado.entity';
import { ConfigCampoProcessoEntity } from './processos/config-campo.entity';
import { ProcessosService } from './processos/processos.service';
import { ProcessosController } from './processos/processos.controller';
import { AndamentoEntity } from './andamentos/andamento.entity';
import { AndamentosService } from './andamentos/andamentos.service';
import { AndamentosController } from './andamentos/andamentos.controller';
import { PrazoEntity } from './prazos/prazo.entity';
import { PrazosService } from './prazos/prazos.service';
import { PrazosController } from './prazos/prazos.controller';
import { PrepostoEntity } from './prepostos/preposto.entity';
import { PrepostosService } from './prepostos/prepostos.service';
import { PrepostosController } from './prepostos/prepostos.controller';
import {
  AudienciaEntity,
  TestemunhaEntity,
} from './audiencias/audiencia.entity';
import { AudienciasService } from './audiencias/audiencias.service';
import { AudienciasController } from './audiencias/audiencias.controller';
import {
  ConfigDiariosEntity,
  CredenciadoEntity,
  ListaDiariosEntity,
  OcorrenciaPublicacaoEntity,
  PublicacaoEntity,
} from './diarios/diarios.entity';
import { PublicacoesService } from './diarios/publicacoes.service';
import { PublicacoesController } from './diarios/publicacoes.controller';
import { DiariosService } from './diarios/diarios.service';
import { DiariosController } from './diarios/diarios.controller';
import { AvisosJuridicoService } from './avisos.service';
import {
  PreParticipanteEntity,
  TarefaVinculadaEntity,
} from './participantes/participantes.entity';
import { PreParticipantesService } from './participantes/pre-participantes.service';
import { TarefasVinculadasService } from './participantes/tarefas-vinculadas.service';
import {
  PreParticipantesController,
  TarefasProcessoController,
  TarefasPublicacaoController,
} from './participantes/participantes.controller';
import {
  AcordoEntity,
  AndamentoAcordoEntity,
  LancamentoEntity,
} from './financeiro/financeiro-processo.entity';
import { LancamentosService } from './financeiro/lancamentos.service';
import { AcordosService } from './financeiro/acordos.service';
import {
  AcordosController,
  LancamentosController,
} from './financeiro/financeiro-processo.controller';
import {
  ContratoHonorariosEntity,
  ParcelaHonorariosEntity,
} from './honorarios/honorarios.entity';
import { HonorariosService } from './honorarios/honorarios.service';
import { HonorariosController } from './honorarios/honorarios.controller';
import {
  EventoRequisitorioEntity,
  RequisitorioEntity,
} from './requisitorios/requisitorio.entity';
import { RequisitoriosService } from './requisitorios/requisitorios.service';
import { RequisitoriosController } from './requisitorios/requisitorios.controller';
import { JurisprudenciaEntity } from './jurisprudencias/jurisprudencia.entity';
import { JurisprudenciasService } from './jurisprudencias/jurisprudencias.service';
import { JurisprudenciasController } from './jurisprudencias/jurisprudencias.controller';
import { GraficosService } from './graficos/graficos.service';
import { GraficosController } from './graficos/graficos.controller';
import { CalculoEntity } from './calculos/calculo.entity';
import { CalculosService } from './calculos/calculos.service';
import { CalculosController } from './calculos/calculos.controller';
import { AnamneseEntity } from './anamnese/anamnese.entity';
import { AnamneseService } from './anamnese/anamnese.service';
import { AnamneseController } from './anamnese/anamnese.controller';
import { IaJuridicaService } from './ia/ia-juridica.service';
import { IaJuridicaController } from './ia/ia-juridica.controller';
import { DevedorEntity, DividaEntity } from './cobrancas/devedor.entity';
import { DevedoresService } from './cobrancas/devedores.service';
import { DevedoresController } from './cobrancas/devedores.controller';
import { RelatoriosDevedoresService } from './cobrancas/relatorios.service';
import { RelatoriosDevedoresController } from './cobrancas/relatorios.controller';
import { PeticaoService } from './cobrancas/peticao.service';
import { PeticaoController } from './cobrancas/peticao.controller';
import { IaConfigModule } from '../ia-config/ia-config.module';
import { IndicesCorrecaoModule } from '../indices-correcao/indices-correcao.module';
import { AuthModule } from '../auth/auth.module';
import { TenantModulesModule } from '../tenant-modules/tenant-modules.module';
import { AdministrativoModule } from '../administrativo/administrativo.module';
import { PessoasModule } from '../pessoas/pessoas.module';
import { CadastrosModule } from '../cadastros/cadastros.module';
import { FinanceiroModule } from '../financeiro/financeiro.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ForoEntity,
      PastaAutomaticaEntity,
      ProcessoEntity,
      ProcessoParteEntity,
      ProcessoAdvogadoEntity,
      ConfigCampoProcessoEntity,
      AndamentoEntity,
      PrazoEntity,
      PrepostoEntity,
      AudienciaEntity,
      TestemunhaEntity,
      PublicacaoEntity,
      OcorrenciaPublicacaoEntity,
      ListaDiariosEntity,
      CredenciadoEntity,
      ConfigDiariosEntity,
      PreParticipanteEntity,
      TarefaVinculadaEntity,
      LancamentoEntity,
      AcordoEntity,
      AndamentoAcordoEntity,
      ContratoHonorariosEntity,
      ParcelaHonorariosEntity,
      RequisitorioEntity,
      EventoRequisitorioEntity,
      JurisprudenciaEntity,
      CalculoEntity,
      AnamneseEntity,
      DevedorEntity,
      DividaEntity,
    ]),
    AuthModule,
    TenantModulesModule,
    AdministrativoModule,
    PessoasModule,
    CadastrosModule,
    FinanceiroModule,
    IndicesCorrecaoModule,
    IaConfigModule,
  ],
  controllers: [
    ForosController,
    PastasAutomaticasController,
    ProcessosController,
    AndamentosController,
    PrazosController,
    PrepostosController,
    AudienciasController,
    PublicacoesController,
    DiariosController,
    PreParticipantesController,
    TarefasProcessoController,
    TarefasPublicacaoController,
    LancamentosController,
    AcordosController,
    HonorariosController,
    RequisitoriosController,
    JurisprudenciasController,
    GraficosController,
    CalculosController,
    AnamneseController,
    IaJuridicaController,
    DevedoresController,
    RelatoriosDevedoresController,
    PeticaoController,
  ],
  providers: [
    ForosService,
    PastasAutomaticasService,
    ProcessosService,
    AvisosJuridicoService,
    AndamentosService,
    PrazosService,
    PrepostosService,
    AudienciasService,
    PublicacoesService,
    DiariosService,
    PreParticipantesService,
    TarefasVinculadasService,
    LancamentosService,
    AcordosService,
    HonorariosService,
    RequisitoriosService,
    JurisprudenciasService,
    GraficosService,
    CalculosService,
    AnamneseService,
    IaJuridicaService,
    DevedoresService,
    RelatoriosDevedoresService,
    PeticaoService,
  ],
  exports: [
    ForosService,
    PastasAutomaticasService,
    ProcessosService,
    PrazosService,
  ],
})
export class JuridicoModule {}
