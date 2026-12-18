/*
 * App.tsx — GlobalOffice root router
 * Defines public and protected routes with auth guard and layout nesting
 *
 * Carregamento sob demanda: cada tela é baixada só quando é aberta pela primeira vez
 * (lazy). Assim a entrada no sistema não precisa baixar as 150+ telas de uma vez.
 * Login, troca de senha e "não encontrado" continuam no pacote inicial.
 */

import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/guards/ProtectedRoute";
import AppLayout from "./layout/AppLayout";
import { ScrollToTop } from "./components/common/ScrollToTop";
import { CarregandoPagina } from "./components/common/CarregandoPagina";

// GlobalOffice pages
import LoginPage from "./pages/auth/LoginPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import TrocarSenhaPage from "./pages/auth/TrocarSenhaPage";
const DashboardPage = lazy(() => import("./pages/inicio/DashboardPage"));
const UsuariosPage = lazy(() => import("./pages/usuarios/UsuariosPage"));
const PerfisPage = lazy(() => import("./pages/usuarios/PerfisPage"));

// Cadastros
const AdvogadosPage = lazy(() => import("./pages/cadastros/AdvogadosPage"));
const AdvogadoContrarioPage = lazy(() => import("./pages/cadastros/AdvogadoContrarioPage"));
const ImpostosPage = lazy(() => import("./pages/cadastros/ImpostosPage"));
const ProdutosPage = lazy(() => import("./pages/cadastros/ProdutosPage"));
const ServicosPage = lazy(() => import("./pages/cadastros/ServicosPage"));
const TaxasPage = lazy(() => import("./pages/cadastros/TaxasPage"));
const ContasFinanceirasPage = lazy(() => import("./pages/cadastros/ContasFinanceirasPage"));
const FormasPagamentoPage = lazy(() => import("./pages/cadastros/FormasPagamentoPage"));
const GruposEconomicosPage = lazy(() => import("./pages/cadastros/GruposEconomicosPage"));
const PlanoContasPage = lazy(() => import("./pages/cadastros/PlanoContasPage"));
const EstruturaDrePage = lazy(() => import("./pages/cadastros/EstruturaDrePage"));

// Master — Cadastros
const CadastroPessoasPage = lazy(() => import("./pages/master/cadastros/CadastroPessoasPage"));
const SmtpPage = lazy(() => import("./pages/master/cadastros/SmtpPage"));
const ConsultaPessoasPage = lazy(() => import("./pages/master/cadastros/ConsultaPessoasPage"));
const EmpresasPage = lazy(() => import("./pages/master/cadastros/EmpresasPage"));
const EscritoriosPage = lazy(() => import("./pages/master/cadastros/EscritoriosPage"));
const EstruturaOrgPage = lazy(() => import("./pages/master/cadastros/EstruturaOrgPage"));

// Master — WhatsApp
const ConfigurarWhatsappPage = lazy(() => import("./pages/master/whatsapp/ConfigurarWhatsappPage"));
const ConfigurarChatbotPage = lazy(() => import("./pages/master/whatsapp/ConfigurarChatbotPage"));
const HistoricoMensagensPage = lazy(() => import("./pages/master/whatsapp/HistoricoMensagensPage"));

// Master — IA
const ConfigurarChatGPTPage = lazy(() => import("./pages/master/ia/ConfigurarChatGPTPage"));
const ConfigurarGeminiPage = lazy(() => import("./pages/master/ia/ConfigurarGeminiPage"));
const ConfigurarClaudePage = lazy(() => import("./pages/master/ia/ConfigurarClaudePage"));

// Master — Tabelas
const Autenticacao2FAPage = lazy(() => import("./pages/master/tabelas/Autenticacao2FAPage"));
const ClassificacoesClientesPage = lazy(() => import("./pages/master/tabelas/ClassificacoesClientesPage"));
const ConexoesAtivasPage = lazy(() => import("./pages/master/tabelas/ConexoesAtivasPage"));
const GruposClientesPage = lazy(() => import("./pages/master/tabelas/GruposClientesPage"));
const IndicesCorrecaoPage = lazy(() => import("./pages/master/tabelas/IndicesCorrecaoPage"));
const MateriasPage = lazy(() => import("./pages/master/tabelas/MateriasPage"));
const TabelasCorrecaoPage = lazy(() => import("./pages/master/tabelas/TabelasCorrecaoPage"));
const TiposContatoPage = lazy(() => import("./pages/master/tabelas/TiposContatoPage"));
const TiposDocumentoPage = lazy(() => import("./pages/master/tabelas/TiposDocumentoPage"));
const TiposPerfilPage = lazy(() => import("./pages/master/tabelas/TiposPerfilPage"));
const TratamentosPage = lazy(() => import("./pages/master/tabelas/TratamentosPage"));
const ProfissoesPage = lazy(() => import("./pages/master/tabelas/ProfissoesPage"));
const RamosAtividadePage = lazy(() => import("./pages/master/tabelas/RamosAtividadePage"));
const MenuSistemaPage = lazy(() => import("./pages/master/configuracoes/MenuSistemaPage"));

// Tabelas genéricas
const AreasPage = lazy(() => import("./pages/tabelas/AreasPage"));
const AssuntosAtendimentoPage = lazy(() => import("./pages/tabelas/AssuntosAtendimentoPage"));
const AssuntosTarefasPage = lazy(() => import("./pages/tabelas/AssuntosTarefasPage"));
const CentrosCustosPage = lazy(() => import("./pages/tabelas/CentrosCustosPage"));
const CfopPage = lazy(() => import("./pages/tabelas/CfopPage"));
const ClasseProcessosPage = lazy(() => import("./pages/tabelas/ClasseProcessosPage"));
const ClassAdvogadosPage = lazy(() => import("./pages/tabelas/ClassAdvogadosPage"));
const ClassProcessosPage = lazy(() => import("./pages/tabelas/ClassProcessosPage"));
const ClassTarefasPage = lazy(() => import("./pages/tabelas/ClassTarefasPage"));
const ClassFinanceirasPage = lazy(() => import("./pages/tabelas/ClassFinanceirasPage"));
const CompromissosPrazosPage = lazy(() => import("./pages/tabelas/CompromissosPrazosPage"));
const CsosnPage = lazy(() => import("./pages/tabelas/CsosnPage"));
const CstCofinsPage = lazy(() => import("./pages/tabelas/CstCofinsPage"));
const CstIcmsPage = lazy(() => import("./pages/tabelas/CstIcmsPage"));
const CstIpiPage = lazy(() => import("./pages/tabelas/CstIpiPage"));
const CstPisPage = lazy(() => import("./pages/tabelas/CstPisPage"));
const EspecialidadesAdvPage = lazy(() => import("./pages/tabelas/EspecialidadesAdvPage"));
const FasesAcordoPage = lazy(() => import("./pages/tabelas/FasesAcordoPage"));
const FasesProcessoPage = lazy(() => import("./pages/tabelas/FasesProcessoPage"));
const HistoricoPadraoPage = lazy(() => import("./pages/tabelas/HistoricoPadraoPage"));
const InstrucoesPadronizadasPage = lazy(() => import("./pages/tabelas/InstrucoesPadronizadasPage"));
const ItensCobrancaPage = lazy(() => import("./pages/tabelas/ItensCobrancaPage"));
const JustCancelamentoPage = lazy(() => import("./pages/tabelas/JustCancelamentoPage"));
const JustInutilizacaoPage = lazy(() => import("./pages/tabelas/JustInutilizacaoPage"));
const NaturezaOperacaoPage = lazy(() => import("./pages/tabelas/NaturezaOperacaoPage"));
const ObjetoAcaoPage = lazy(() => import("./pages/tabelas/ObjetoAcaoPage"));
const ObsPadronizadaPage = lazy(() => import("./pages/tabelas/ObsPadronizadaPage"));
const OpcoesPagamentoPage = lazy(() => import("./pages/tabelas/OpcoesPagamentoPage"));
const OrgaoJulgadorPage = lazy(() => import("./pages/tabelas/OrgaoJulgadorPage"));
const OrigemMercadoriasPage = lazy(() => import("./pages/tabelas/OrigemMercadoriasPage"));
const QualificacoesPage = lazy(() => import("./pages/tabelas/QualificacoesPage"));
const RamosDireitoPage = lazy(() => import("./pages/tabelas/RamosDireitoPage"));
const RelatoresPage = lazy(() => import("./pages/tabelas/RelatoresPage"));
const SituacoesAcordoPage = lazy(() => import("./pages/tabelas/SituacoesAcordoPage"));
const SituacoesProcessoPage = lazy(() => import("./pages/tabelas/SituacoesProcessoPage"));
const TabelaHonorariosPage = lazy(() => import("./pages/tabelas/TabelaHonorariosPage"));
const TarefasFinanceirasPage = lazy(() => import("./pages/tabelas/TarefasFinanceirasPage"));
const TiposAcaoPage = lazy(() => import("./pages/tabelas/TiposAcaoPage"));
const TiposAbonoPage = lazy(() => import("./pages/tabelas/TiposAbonoPage"));
const TiposAtendimentoPage = lazy(() => import("./pages/tabelas/TiposAtendimentoPage"));
const TiposAudienciaPage = lazy(() => import("./pages/tabelas/TiposAudienciaPage"));
const TiposCobrancaPage = lazy(() => import("./pages/tabelas/TiposCobrancaPage"));
const SeriesNfePage = lazy(() => import("./pages/tabelas/SeriesNfePage"));
const TipoOperacaoPage = lazy(() => import("./pages/tabelas/TipoOperacaoPage"));
const TiposCompromissoPage = lazy(() => import("./pages/tabelas/TiposCompromissoPage"));
const TiposContratoPage = lazy(() => import("./pages/tabelas/TiposContratoPage"));
const TiposExecucaoPage = lazy(() => import("./pages/tabelas/TiposExecucaoPage"));
const TiposMovimentoPage = lazy(() => import("./pages/tabelas/TiposMovimentoPage"));
const TiposTarefaPage = lazy(() => import("./pages/tabelas/TiposTarefaPage"));
const TiposSentencaPage = lazy(() => import("./pages/tabelas/TiposSentencaPage"));

// Administrativo
const AgendaAtendimentoPage = lazy(() => import("./pages/administrativo/AgendaAtendimentoPage"));
const AgendaGeralPage = lazy(() => import("./pages/administrativo/AgendaGeralPage"));
const CalendarioPage = lazy(() => import("./pages/administrativo/CalendarioPage"));
const ConsultaCalendarioPage = lazy(() => import("./pages/administrativo/ConsultaCalendarioPage"));
const AgendaUnificadaPage = lazy(() => import("./pages/administrativo/AgendaUnificadaPage"));
const RegistroEventosPage = lazy(() => import("./pages/administrativo/RegistroEventosPage"));
const ConsultaAtendimentoPage = lazy(() => import("./pages/administrativo/ConsultaAtendimentoPage"));
const RegistroAtendimentoPage = lazy(() => import("./pages/administrativo/RegistroAtendimentoPage"));
const ConsultaBancoHorasPage = lazy(() => import("./pages/administrativo/ConsultaBancoHorasPage"));
const CronometrosPage = lazy(() => import("./pages/administrativo/CronometrosPage"));
const LancamentoAtividadesPage = lazy(() => import("./pages/administrativo/LancamentoAtividadesPage"));
const ConsultaTarefasPage = lazy(() => import("./pages/administrativo/ConsultaTarefasPage"));
const FluxoTarefasPage = lazy(() => import("./pages/administrativo/FluxoTarefasPage"));
const QuadroAtividadesPage = lazy(() => import("./pages/administrativo/QuadroAtividadesPage"));
const QuadroKanbanPage = lazy(() => import("./pages/administrativo/QuadroKanbanPage"));
const RegistroTarefasPage = lazy(() => import("./pages/administrativo/RegistroTarefasPage"));
const ControleAcessoPage = lazy(() => import("./pages/administrativo/ControleAcessoPage"));
const ConfigZoomPage = lazy(() => import("./pages/administrativo/ConfigZoomPage"));
const DocumentosDigitalizadosPage = lazy(() => import("./pages/administrativo/DocumentosDigitalizadosPage"));
const DocumentosRegistradosPage = lazy(() => import("./pages/administrativo/DocumentosRegistradosPage"));
const EditorDocumentosPage = lazy(() => import("./pages/administrativo/EditorDocumentosPage"));
const GeracaoImpressaoPage = lazy(() => import("./pages/administrativo/GeracaoImpressaoPage"));
const ConfiguracoesFolhaPage = lazy(() => import("./pages/administrativo/ConfiguracoesFolhaPage"));
const ConsultaPontoPage = lazy(() => import("./pages/administrativo/ponto/ConsultaPontoPage"));
const AjustesPontoPage = lazy(() => import("./pages/administrativo/ponto/AjustesPontoPage"));
const GradesHorarioPage = lazy(() => import("./pages/administrativo/ponto/GradesHorarioPage"));
const ConfigPontoPage = lazy(() => import("./pages/administrativo/ponto/ConfigPontoPage"));
const LeadsCrmPage = lazy(() => import("./pages/administrativo/crm/LeadsCrmPage"));
const MensagensPadraoPage = lazy(() => import("./pages/administrativo/crm/MensagensPadraoPage"));
const RedesSociaisPage = lazy(() => import("./pages/administrativo/crm/RedesSociaisPage"));
const PainelGestorPage = lazy(() => import("./pages/administrativo/PainelGestorPage"));

// Financeiro — Receitas
const ConsultaReceitasPage = lazy(() => import("./pages/financeiro/receitas/ConsultaReceitasPage"));
const LancamentoReceitasPage = lazy(() => import("./pages/financeiro/receitas/LancamentoReceitasPage"));
const QuitacaoReceitasPage = lazy(() => import("./pages/financeiro/receitas/QuitacaoReceitasPage"));
const EstornosReceitasPage = lazy(() => import("./pages/financeiro/receitas/EstornosReceitasPage"));

// Financeiro — Despesas
const ConsultaDespesasPage = lazy(() => import("./pages/financeiro/despesas/ConsultaDespesasPage"));
const LancamentoDespesasPage = lazy(() => import("./pages/financeiro/despesas/LancamentoDespesasPage"));
const QuitacaoDespesasPage = lazy(() => import("./pages/financeiro/despesas/QuitacaoDespesasPage"));
const EstornosDespesasPage = lazy(() => import("./pages/financeiro/despesas/EstornosDespesasPage"));

// Financeiro — Contas
const MovimentacaoContasPage = lazy(() => import("./pages/financeiro/contas/MovimentacaoContasPage"));

// Financeiro — DRE e Fluxo de Caixa
const DrePage = lazy(() => import("./pages/financeiro/dre/DrePage"));
const FluxoCaixaPage = lazy(() => import("./pages/financeiro/fluxo-caixa/FluxoCaixaPage"));

// Financeiro — Rascunhos
const ConsultaRascunhosPage = lazy(() => import("./pages/financeiro/rascunho/ConsultaRascunhosPage"));
const LancamentoRascunhosPage = lazy(() => import("./pages/financeiro/rascunho/LancamentoRascunhosPage"));

// Financeiro — Contratos
const ConsultaContratosPage = lazy(() => import("./pages/financeiro/contratos/ConsultaContratosPage"));
const CadastroContratosPage = lazy(() => import("./pages/financeiro/contratos/CadastroContratosPage"));

// Financeiro — Configurações
const EmpresaAtivaPage = lazy(() => import("./pages/financeiro/config/EmpresaAtivaPage"));
const PadraoReceitasPage = lazy(() => import("./pages/financeiro/config/PadraoReceitasPage"));
const ConfigBoletosPage = lazy(() => import("./pages/financeiro/config/ConfigBoletosPage"));
const ConfigAsaasPage = lazy(() => import("./pages/financeiro/config/ConfigAsaasPage"));
const ConfigComissoesPage = lazy(() => import("./pages/financeiro/config/ConfigComissoesPage"));
const ConfigNfePage = lazy(() => import("./pages/financeiro/config/ConfigNfePage"));
const ConfigNfsePage = lazy(() => import("./pages/financeiro/config/ConfigNfsePage"));
const ConfigCobrancaPage = lazy(() => import("./pages/financeiro/config/ConfigCobrancaPage"));
const ModelosNotasPage = lazy(() => import("./pages/financeiro/config/ModelosNotasPage"));

// Financeiro — Boletos
const ArquivoRemessaPage = lazy(() => import("./pages/financeiro/boletos/ArquivoRemessaPage"));
const ArquivoRetornoPage = lazy(() => import("./pages/financeiro/boletos/ArquivoRetornoPage"));
const CadastroBoletosPage = lazy(() => import("./pages/financeiro/boletos/CadastroBoletosPage"));
const ConsultaBoletosPage = lazy(() => import("./pages/financeiro/boletos/ConsultaBoletosPage"));

// Financeiro — Comissões
const ConsultaComissoesPage = lazy(() => import("./pages/financeiro/comissoes/ConsultaComissoesPage"));
const ControleComissoesPage = lazy(() => import("./pages/financeiro/comissoes/ControleComissoesPage"));

// Financeiro — Conciliação Bancária
const ConciliacaoBancariaPage = lazy(() => import("./pages/financeiro/contas/ConciliacaoBancariaPage"));

// Financeiro — Títulos de Cobrança
const TitulosCobrancaPage = lazy(() => import("./pages/financeiro/contratos/TitulosCobrancaPage"));

// Financeiro — Propostas
const PropostasPage = lazy(() => import("./pages/financeiro/propostas/PropostasPage"));

// Financeiro — Estoque
const ConsultaEstoquePage = lazy(() => import("./pages/financeiro/estoque/ConsultaEstoquePage"));
const MovimentacaoEstoquePage = lazy(() => import("./pages/financeiro/estoque/MovimentacaoEstoquePage"));

// Financeiro — Gestão de Cobrança
const UnidadesCobrancaPage = lazy(() => import("./pages/financeiro/gestao-cobranca/UnidadesCobrancaPage"));
const ImportacaoExcelPage = lazy(() => import("./pages/financeiro/gestao-cobranca/ImportacaoExcelPage"));
const RegistrosCobrancaPage = lazy(() => import("./pages/financeiro/gestao-cobranca/RegistrosCobrancaPage"));
const RelatoriosCobrancaPage = lazy(() => import("./pages/financeiro/gestao-cobranca/RelatoriosCobrancaPage"));
const TextosNotificacaoPage = lazy(() => import("./pages/financeiro/gestao-cobranca/TextosNotificacaoPage"));

// Financeiro — NFS-e
const EnviarXmlContadorPage = lazy(() => import("./pages/financeiro/nfse/EnviarXmlContadorPage"));
const ImportacaoXmlPage = lazy(() => import("./pages/financeiro/nfse/ImportacaoXmlPage"));
const StatusServicoNfsePage = lazy(() => import("./pages/financeiro/nfse/StatusServicoNfsePage"));

// Fallback
import NotFound from "./pages/OtherPage/NotFound";
const ForosPage = lazy(() => import("./pages/juridico/foros/ForosPage"));
const PastaAutomaticaPage = lazy(() => import("./pages/juridico/PastaAutomaticaPage"));
const ProcessosPage = lazy(() => import("./pages/juridico/processos/ProcessosPage"));
const AndamentosPage = lazy(() => import("./pages/juridico/andamentos/AndamentosPage"));
const PrazosPage = lazy(() => import("./pages/juridico/prazos/PrazosPage"));
const AudienciasPage = lazy(() => import("./pages/juridico/audiencias/AudienciasPage"));
const PrepostosPage = lazy(() => import("./pages/juridico/audiencias/PrepostosPage"));
const GestorPublicacoesPage = lazy(() => import("./pages/juridico/diarios/GestorPublicacoesPage"));
const ListasDiariosPage = lazy(() => import("./pages/juridico/diarios/ListasDiariosPage"));
const CredenciadosPage = lazy(() => import("./pages/juridico/diarios/CredenciadosPage"));
const ConfigDiariosPage = lazy(() => import("./pages/juridico/diarios/ConfigDiariosPage"));
const PreParticipantesPage = lazy(() => import("./pages/juridico/participantes/PreParticipantesPage"));
const TarefasVinculadasPage = lazy(() => import("./pages/juridico/participantes/TarefasVinculadasPage"));
const FinanceiroJuridicoPage = lazy(() => import("./pages/juridico/financeiro/FinanceiroJuridicoPage"));
const AcordosPage = lazy(() => import("./pages/juridico/financeiro/AcordosPage"));
const ContratosHonorariosPage = lazy(() => import("./pages/juridico/honorarios/ContratosHonorariosPage"));
const ParcelasHonorariosPage = lazy(() => import("./pages/juridico/honorarios/ParcelasHonorariosPage"));
const RequisitoriosPage = lazy(() => import("./pages/juridico/requisitorios/RequisitoriosPage"));
const JurisprudenciasPage = lazy(() => import("./pages/juridico/jurisprudencias/JurisprudenciasPage"));
const GraficosPage = lazy(() => import("./pages/juridico/graficos/GraficosPage"));
const AtualizacaoMonetariaPage = lazy(() => import("./pages/juridico/calculos/AtualizacaoMonetariaPage"));
const AnamnesePage = lazy(() => import("./pages/juridico/anamnese/AnamnesePage"));
const DevedoresPage = lazy(() => import("./pages/juridico/cobrancas/DevedoresPage"));
const ConsultaDevedoresPage = lazy(() => import("./pages/juridico/cobrancas/ConsultaDevedoresPage"));
const GerarPeticaoPage = lazy(() => import("./pages/juridico/cobrancas/GerarPeticaoPage"));
const EmDesenvolvimentoPage = lazy(() => import("./pages/EmDesenvolvimentoPage"));

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <Suspense fallback={<CarregandoPagina telaInteira />}>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/trocar-senha" element={<TrocarSenhaPage />} />

          {/* Protected routes inside AppLayout */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />

            {/* User management — master path */}
            <Route
              path="/admin/usuarios"
              element={
                <ProtectedRoute requireMaster>
                  <UsuariosPage />
                </ProtectedRoute>
              }
            />

            {/* User management — client path */}
            <Route path="/usuarios" element={<UsuariosPage />} />
            <Route path="/usuarios/perfis" element={<PerfisPage />} />

            {/* Cadastros — acessível a master e clientes */}
            <Route path="/cadastros/pessoas" element={<CadastroPessoasPage />} />
            <Route path="/cadastros/smtp" element={<SmtpPage />} />
            <Route path="/cadastros/consulta-pessoas" element={<ConsultaPessoasPage />} />
            <Route path="/cadastros/empresas" element={<EmpresasPage />} />
            <Route path="/cadastros/escritorios" element={<EscritoriosPage />} />
            <Route path="/cadastros/estrutura-organizacional" element={<EstruturaOrgPage />} />
            <Route path="/cadastros/advogados" element={<AdvogadosPage />} />
            <Route path="/cadastros/advogado-contrario" element={<AdvogadoContrarioPage />} />
            <Route path="/cadastros/impostos" element={<ImpostosPage />} />
            <Route path="/cadastros/produtos" element={<ProdutosPage />} />
            <Route path="/cadastros/servicos" element={<ServicosPage />} />
            <Route path="/cadastros/taxas" element={<TaxasPage />} />
            <Route path="/cadastros/contas-financeiras" element={<ContasFinanceirasPage />} />
            <Route path="/cadastros/formas-pagamento" element={<FormasPagamentoPage />} />
            <Route path="/cadastros/grupos-economicos" element={<GruposEconomicosPage />} />
            <Route path="/cadastros/plano-contas" element={<PlanoContasPage />} />
            <Route path="/cadastros/estrutura-dre" element={<EstruturaDrePage />} />
            <Route path="/cadastros/tabela-honorarios" element={<TabelaHonorariosPage />} />

            {/* WhatsApp — acessível a master e clientes com módulo contratado */}
            <Route path="/whatsapp/config" element={<ConfigurarWhatsappPage />} />
            <Route path="/whatsapp/historico" element={<HistoricoMensagensPage />} />
            {/* Chatbot — somente master */}
            <Route path="/whatsapp/chatbot" element={<ProtectedRoute requireMaster><ConfigurarChatbotPage /></ProtectedRoute>} />

            {/* IA — acessível a master e clientes com módulo contratado */}
            <Route path="/ia/chatgpt" element={<ConfigurarChatGPTPage />} />
            <Route path="/ia/gemini" element={<ConfigurarGeminiPage />} />
            <Route path="/ia/claude" element={<ConfigurarClaudePage />} />

            {/* Tabelas — compartilhadas entre master e clientes */}
            <Route path="/tabelas/autenticacao-2fa" element={<Autenticacao2FAPage />} />
            <Route path="/tabelas/class-clientes" element={<ClassificacoesClientesPage />} />
            <Route path="/tabelas/grupos-clientes" element={<GruposClientesPage />} />
            <Route path="/tabelas/materias" element={<MateriasPage />} />
            <Route path="/tabelas/profissoes" element={<ProfissoesPage />} />
            <Route path="/tabelas/ramos-atividade" element={<RamosAtividadePage />} />
            <Route path="/tabelas/tipos-contato" element={<TiposContatoPage />} />
            <Route path="/tabelas/tipos-documento" element={<TiposDocumentoPage />} />
            <Route path="/tabelas/tratamentos" element={<TratamentosPage />} />
            {/* Tabelas somente master */}
            <Route path="/tabelas/conexoes-ativas" element={<ProtectedRoute requireMaster><ConexoesAtivasPage /></ProtectedRoute>} />
            <Route path="/tabelas/indices-correcao" element={<ProtectedRoute requireMaster><IndicesCorrecaoPage /></ProtectedRoute>} />
            <Route path="/tabelas/tabelas-correcao" element={<ProtectedRoute requireMaster><TabelasCorrecaoPage /></ProtectedRoute>} />
            <Route path="/tabelas/tipos-perfil" element={<ProtectedRoute requireMaster><TiposPerfilPage /></ProtectedRoute>} />

            {/* Tabelas genéricas — clientes e master */}
            <Route path="/tabelas/areas" element={<AreasPage />} />
            <Route path="/tabelas/assuntos-atendimento" element={<AssuntosAtendimentoPage />} />
            <Route path="/tabelas/assuntos-tarefas" element={<AssuntosTarefasPage />} />
            <Route path="/tabelas/centros-custos" element={<CentrosCustosPage />} />
            <Route path="/tabelas/cfop" element={<CfopPage />} />
            <Route path="/tabelas/classe-processos" element={<ClasseProcessosPage />} />
            <Route path="/tabelas/class-advogados" element={<ClassAdvogadosPage />} />
            <Route path="/tabelas/class-processos" element={<ClassProcessosPage />} />
            <Route path="/tabelas/class-tarefas" element={<ClassTarefasPage />} />
            <Route path="/tabelas/class-financeiras" element={<ClassFinanceirasPage />} />
            <Route path="/tabelas/compromissos-prazos" element={<CompromissosPrazosPage />} />
            <Route path="/tabelas/csosn" element={<CsosnPage />} />
            <Route path="/tabelas/cst-cofins" element={<CstCofinsPage />} />
            <Route path="/tabelas/cst-icms" element={<CstIcmsPage />} />
            <Route path="/tabelas/cst-ipi" element={<CstIpiPage />} />
            <Route path="/tabelas/cst-pis" element={<CstPisPage />} />
            <Route path="/tabelas/especialidades-advogados" element={<EspecialidadesAdvPage />} />
            <Route path="/tabelas/fases-acordo" element={<FasesAcordoPage />} />
            <Route path="/tabelas/fases-processo" element={<FasesProcessoPage />} />
            <Route path="/tabelas/historico-padrao" element={<HistoricoPadraoPage />} />
            <Route path="/tabelas/instrucoes-padronizadas" element={<InstrucoesPadronizadasPage />} />
            <Route path="/tabelas/itens-cobranca" element={<ItensCobrancaPage />} />
            <Route path="/tabelas/just-cancelamento" element={<JustCancelamentoPage />} />
            <Route path="/tabelas/just-inutilizacao" element={<JustInutilizacaoPage />} />
            <Route path="/tabelas/natureza-operacao" element={<NaturezaOperacaoPage />} />
            <Route path="/tabelas/objeto-acao" element={<ObjetoAcaoPage />} />
            <Route path="/tabelas/obs-padronizada" element={<ObsPadronizadaPage />} />
            <Route path="/tabelas/opcoes-pagamento" element={<OpcoesPagamentoPage />} />
            <Route path="/tabelas/orgao-julgador" element={<OrgaoJulgadorPage />} />
            <Route path="/tabelas/origem-mercadorias" element={<OrigemMercadoriasPage />} />
            <Route path="/tabelas/qualificacoes" element={<QualificacoesPage />} />
            <Route path="/tabelas/ramos-direito" element={<RamosDireitoPage />} />
            <Route path="/tabelas/relatores" element={<RelatoresPage />} />
            <Route path="/tabelas/situacoes-acordo" element={<SituacoesAcordoPage />} />
            <Route path="/tabelas/situacoes-processo" element={<SituacoesProcessoPage />} />
            <Route path="/tabelas/tabela-honorarios" element={<TabelaHonorariosPage />} />
            <Route path="/tabelas/tarefas-financeiras" element={<TarefasFinanceirasPage />} />
            <Route path="/tabelas/tipos-acao" element={<TiposAcaoPage />} />
            <Route path="/tabelas/tipos-abono" element={<TiposAbonoPage />} />
            <Route path="/tabelas/tipos-atendimento" element={<TiposAtendimentoPage />} />
            <Route path="/tabelas/tipos-audiencia" element={<TiposAudienciaPage />} />
            <Route path="/tabelas/tipos-cobranca" element={<TiposCobrancaPage />} />
            <Route path="/tabelas/series-nfe" element={<SeriesNfePage />} />
            <Route path="/tabelas/tipo-operacao" element={<TipoOperacaoPage />} />
            <Route path="/tabelas/tipos-compromisso" element={<TiposCompromissoPage />} />
            <Route path="/tabelas/tipos-contrato" element={<TiposContratoPage />} />
            <Route path="/tabelas/tipos-execucao" element={<TiposExecucaoPage />} />
            <Route path="/tabelas/tipos-movimento" element={<TiposMovimentoPage />} />
            <Route path="/tabelas/tipos-tarefa" element={<TiposTarefaPage />} />
            <Route path="/tabelas/tipos-sentenca" element={<TiposSentencaPage />} />

            {/* Configurações / Integrações — somente master */}
            <Route path="/configuracoes/menu-sistema" element={<ProtectedRoute requireMaster><MenuSistemaPage /></ProtectedRoute>} />

            {/* Administrativo */}
            <Route path="/administrativo/agenda" element={<AgendaUnificadaPage />} />
            <Route path="/administrativo/agenda-atendimento" element={<AgendaAtendimentoPage />} />
            <Route path="/administrativo/agenda-geral" element={<AgendaGeralPage />} />
            <Route path="/administrativo/calendario" element={<CalendarioPage />} />
            <Route path="/administrativo/consulta-calendario" element={<ConsultaCalendarioPage />} />
            <Route path="/administrativo/eventos" element={<RegistroEventosPage />} />
            <Route path="/administrativo/consulta-atendimento" element={<ConsultaAtendimentoPage />} />
            <Route path="/administrativo/atendimento" element={<RegistroAtendimentoPage />} />
            <Route path="/administrativo/banco-horas/consulta" element={<ConsultaBancoHorasPage />} />
            <Route path="/administrativo/banco-horas/cronometros" element={<CronometrosPage />} />
            <Route path="/administrativo/banco-horas/lancamento" element={<LancamentoAtividadesPage />} />
            <Route path="/administrativo/controladoria/tarefas-consulta" element={<ConsultaTarefasPage />} />
            <Route path="/administrativo/controladoria/fluxo-tarefas" element={<FluxoTarefasPage />} />
            <Route path="/administrativo/controladoria/quadro-atividades" element={<QuadroAtividadesPage />} />
            <Route path="/administrativo/controladoria/kanban" element={<QuadroKanbanPage />} />
            <Route path="/administrativo/controladoria/tarefas" element={<RegistroTarefasPage />} />
            <Route path="/administrativo/controladoria/acesso" element={<ControleAcessoPage />} />
            <Route path="/administrativo/config/zoom" element={<ConfigZoomPage />} />
            <Route path="/administrativo/ponto/consulta" element={<ConsultaPontoPage />} />
            <Route path="/administrativo/ponto/ajustes" element={<AjustesPontoPage />} />
            <Route path="/administrativo/ponto/grades" element={<GradesHorarioPage />} />
            <Route path="/administrativo/ponto/configuracoes" element={<ConfigPontoPage />} />
            <Route path="/administrativo/crm/leads" element={<LeadsCrmPage />} />
            <Route path="/administrativo/crm/mensagens" element={<MensagensPadraoPage />} />
            <Route path="/administrativo/crm/redes-sociais" element={<RedesSociaisPage />} />
            <Route path="/administrativo/controladoria/painel-gestor" element={<PainelGestorPage />} />
            <Route path="/administrativo/documentos/digitalizados" element={<DocumentosDigitalizadosPage />} />
            <Route path="/administrativo/documentos/registrados" element={<DocumentosRegistradosPage />} />
            <Route path="/administrativo/documentos/editor" element={<EditorDocumentosPage />} />
            <Route path="/administrativo/documentos/impressao" element={<GeracaoImpressaoPage />} />
            <Route path="/administrativo/documentos/configuracoes-folha" element={<ConfiguracoesFolhaPage />} />

            {/* Financeiro — Receitas */}
            <Route path="/financeiro/receitas/consulta" element={<ConsultaReceitasPage />} />
            <Route path="/financeiro/receitas/lancamento" element={<LancamentoReceitasPage />} />
            <Route path="/financeiro/receitas/quitacao" element={<QuitacaoReceitasPage />} />
            <Route path="/financeiro/receitas/estornos" element={<EstornosReceitasPage />} />

            {/* Financeiro — Despesas */}
            <Route path="/financeiro/despesas/consulta" element={<ConsultaDespesasPage />} />
            <Route path="/financeiro/despesas/lancamento" element={<LancamentoDespesasPage />} />
            <Route path="/financeiro/despesas/quitacao" element={<QuitacaoDespesasPage />} />
            <Route path="/financeiro/despesas/estornos" element={<EstornosDespesasPage />} />

            {/* Financeiro — Contas */}
            <Route path="/financeiro/contas/movimentacao" element={<MovimentacaoContasPage />} />

            {/* Financeiro — DRE e Fluxo de Caixa */}
            <Route path="/financeiro/dre" element={<DrePage />} />
            <Route path="/financeiro/fluxo-caixa" element={<FluxoCaixaPage />} />

            {/* Financeiro — Rascunhos */}
            <Route path="/financeiro/rascunho/consulta" element={<ConsultaRascunhosPage />} />
            <Route path="/financeiro/rascunho/lancamento" element={<LancamentoRascunhosPage />} />

            {/* Financeiro — Contratos */}
            <Route path="/financeiro/contratos/consulta" element={<ConsultaContratosPage />} />
            <Route path="/financeiro/contratos/cadastro" element={<CadastroContratosPage />} />

            {/* Financeiro — Configurações */}
            <Route path="/financeiro/config/empresa-ativa" element={<EmpresaAtivaPage />} />
            <Route path="/financeiro/config/padrao-receitas" element={<PadraoReceitasPage />} />
            <Route path="/financeiro/config/asaas" element={<ConfigAsaasPage />} />
            <Route path="/financeiro/config/boletos" element={<ConfigBoletosPage />} />
            <Route path="/financeiro/config/comissoes" element={<ConfigComissoesPage />} />
            <Route path="/financeiro/config/nfe" element={<ConfigNfePage />} />
            <Route path="/financeiro/config/nfse" element={<ConfigNfsePage />} />
            <Route path="/financeiro/config/cobranca" element={<ConfigCobrancaPage />} />
            <Route path="/financeiro/config/modelos-notas" element={<ModelosNotasPage />} />

            {/* Financeiro — Boletos */}
            <Route path="/financeiro/boletos/remessa" element={<ArquivoRemessaPage />} />
            <Route path="/financeiro/boletos/retorno" element={<ArquivoRetornoPage />} />
            <Route path="/financeiro/boletos/cadastro" element={<CadastroBoletosPage />} />
            <Route path="/financeiro/boletos/consulta" element={<ConsultaBoletosPage />} />

            {/* Financeiro — Comissões */}
            <Route path="/financeiro/comissoes/consulta" element={<ConsultaComissoesPage />} />
            <Route path="/financeiro/comissoes/controle" element={<ControleComissoesPage />} />

            {/* Financeiro — Conciliação Bancária */}
            <Route path="/financeiro/contas/conciliacao" element={<ConciliacaoBancariaPage />} />

            {/* Financeiro — Títulos de Cobrança */}
            <Route path="/financeiro/contratos/titulos" element={<TitulosCobrancaPage />} />

            {/* Financeiro — Propostas */}
            <Route path="/financeiro/propostas" element={<PropostasPage />} />

            {/* Financeiro — Estoque */}
            <Route path="/financeiro/estoque/consulta" element={<ConsultaEstoquePage />} />
            <Route path="/financeiro/estoque/movimentacao" element={<MovimentacaoEstoquePage />} />

            {/* Financeiro — Gestão de Cobrança */}
            <Route path="/financeiro/gestao-cobranca/unidades" element={<UnidadesCobrancaPage />} />
            <Route path="/financeiro/gestao-cobranca/importacao" element={<ImportacaoExcelPage />} />
            <Route path="/financeiro/gestao-cobranca/registros" element={<RegistrosCobrancaPage />} />
            <Route path="/financeiro/gestao-cobranca/relatorios" element={<RelatoriosCobrancaPage />} />
            <Route path="/financeiro/gestao-cobranca/textos" element={<TextosNotificacaoPage />} />

            {/* Financeiro — NFS-e */}
            <Route path="/financeiro/nfse/xml-contador" element={<EnviarXmlContadorPage />} />
            <Route path="/financeiro/nfse/importacao" element={<ImportacaoXmlPage />} />
            <Route path="/financeiro/nfse/status" element={<StatusServicoNfsePage />} />

            {/* Rota catch-all dentro do layout — telas ainda não desenvolvidas */}
            {/* Jurídico */}
            <Route path="/juridico/foros/cadastro" element={<ForosPage modo="cadastro" />} />
            <Route path="/juridico/foros/consulta" element={<ForosPage modo="consulta" />} />
            <Route path="/juridico/pasta-automatica" element={<PastaAutomaticaPage />} />
            <Route path="/juridico/processos/cadastro" element={<ProcessosPage modo="cadastro" />} />
            <Route path="/juridico/processos/consulta" element={<ProcessosPage modo="consulta" />} />
            <Route path="/juridico/processos/cadastro/:id" element={<ProcessosPage modo="cadastro" />} />
            <Route path="/juridico/andamentos" element={<AndamentosPage />} />
            <Route path="/juridico/prazos/cadastro" element={<PrazosPage modo="cadastro" />} />
            <Route path="/juridico/prazos/consulta" element={<PrazosPage modo="consulta" />} />
            <Route path="/juridico/audiencias/registro" element={<AudienciasPage modo="registro" />} />
            <Route path="/juridico/audiencias/consulta" element={<AudienciasPage modo="consulta" />} />
            <Route path="/juridico/audiencias/prepostos" element={<PrepostosPage />} />
            <Route path="/juridico/diarios/gestor" element={<GestorPublicacoesPage modo="gestor" />} />
            <Route path="/juridico/diarios/publicacoes" element={<GestorPublicacoesPage modo="consulta" />} />
            <Route path="/juridico/diarios/destaques" element={<ListasDiariosPage key="destaque" tipo="destaque" />} />
            <Route path="/juridico/diarios/excecoes-orgaos" element={<ListasDiariosPage key="excecao-orgao" tipo="excecao-orgao" />} />
            <Route path="/juridico/diarios/excecoes-varas" element={<ListasDiariosPage key="excecao-vara" tipo="excecao-vara" />} />
            <Route path="/juridico/diarios/nomes" element={<CredenciadosPage />} />
            <Route path="/juridico/diarios/config" element={<ConfigDiariosPage />} />
            <Route path="/juridico/diarios/tarefas" element={<TarefasVinculadasPage key="publicacao" origem="publicacao" />} />
            <Route path="/juridico/tarefas-processo" element={<TarefasVinculadasPage key="processo" origem="processo" />} />
            <Route path="/juridico/pre-participantes" element={<PreParticipantesPage />} />
            <Route path="/juridico/financeiro" element={<FinanceiroJuridicoPage />} />
            <Route path="/juridico/acordos/cadastro" element={<AcordosPage key="cadastro" modo="cadastro" />} />
            <Route path="/juridico/acordos/consulta" element={<AcordosPage key="consulta" modo="consulta" />} />
            <Route path="/juridico/contratos-honorarios/cadastro" element={<ContratosHonorariosPage />} />
            <Route path="/juridico/contratos-honorarios/consulta" element={<ParcelasHonorariosPage key="consulta" modo="consulta" />} />
            <Route path="/juridico/contratos-honorarios/parcelas" element={<ParcelasHonorariosPage key="parcelas" modo="parcelas" />} />
            <Route path="/juridico/rpv-precatorios" element={<RequisitoriosPage />} />
            <Route path="/juridico/jurisprudencias/registro" element={<JurisprudenciasPage key="registro" modo="registro" />} />
            <Route path="/juridico/jurisprudencias/pesquisa" element={<JurisprudenciasPage key="pesquisa" modo="pesquisa" />} />
            <Route path="/juridico/graficos" element={<GraficosPage />} />
            <Route path="/juridico/calculos/atualizacao-monetaria" element={<AtualizacaoMonetariaPage />} />
            <Route path="/juridico/anamnese" element={<AnamnesePage />} />
            <Route path="/juridico/cobrancas/devedores" element={<DevedoresPage />} />
            <Route path="/juridico/cobrancas/consulta" element={<ConsultaDevedoresPage />} />
            <Route path="/juridico/cobrancas/peticao" element={<GerarPeticaoPage />} />
            <Route path="*" element={<EmDesenvolvimentoPage />} />
          </Route>

          {/* Fallback para rotas fora do layout (login, reset-password não encontradas) */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </Router>
    </AuthProvider>
  );
}
