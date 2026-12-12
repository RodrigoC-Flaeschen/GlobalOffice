/*
 * App.tsx — GlobalOffice root router
 * Defines public and protected routes with auth guard and layout nesting
 */

import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/guards/ProtectedRoute";
import AppLayout from "./layout/AppLayout";
import { ScrollToTop } from "./components/common/ScrollToTop";

// GlobalOffice pages
import LoginPage from "./pages/auth/LoginPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import TrocarSenhaPage from "./pages/auth/TrocarSenhaPage";
import DashboardPage from "./pages/inicio/DashboardPage";
import UsuariosPage from "./pages/usuarios/UsuariosPage";
import PerfisPage from "./pages/usuarios/PerfisPage";

// Cadastros
import AdvogadosPage from "./pages/cadastros/AdvogadosPage";
import AdvogadoContrarioPage from "./pages/cadastros/AdvogadoContrarioPage";
import ImpostosPage from "./pages/cadastros/ImpostosPage";
import ProdutosPage from "./pages/cadastros/ProdutosPage";
import ServicosPage from "./pages/cadastros/ServicosPage";
import TaxasPage from "./pages/cadastros/TaxasPage";
import ContasFinanceirasPage from "./pages/cadastros/ContasFinanceirasPage";
import FormasPagamentoPage from "./pages/cadastros/FormasPagamentoPage";
import GruposEconomicosPage from "./pages/cadastros/GruposEconomicosPage";
import PlanoContasPage from "./pages/cadastros/PlanoContasPage";
import EstruturaDrePage from "./pages/cadastros/EstruturaDrePage";

// Master — Cadastros
import CadastroPessoasPage from "./pages/master/cadastros/CadastroPessoasPage";
import SmtpPage from "./pages/master/cadastros/SmtpPage";
import ConsultaPessoasPage from "./pages/master/cadastros/ConsultaPessoasPage";
import EmpresasPage from "./pages/master/cadastros/EmpresasPage";
import EscritoriosPage from "./pages/master/cadastros/EscritoriosPage";
import EstruturaOrgPage from "./pages/master/cadastros/EstruturaOrgPage";

// Master — WhatsApp
import ConfigurarWhatsappPage from "./pages/master/whatsapp/ConfigurarWhatsappPage";
import ConfigurarChatbotPage from "./pages/master/whatsapp/ConfigurarChatbotPage";
import HistoricoMensagensPage from "./pages/master/whatsapp/HistoricoMensagensPage";

// Master — IA
import ConfigurarChatGPTPage from "./pages/master/ia/ConfigurarChatGPTPage";
import ConfigurarGeminiPage from "./pages/master/ia/ConfigurarGeminiPage";
import ConfigurarClaudePage from "./pages/master/ia/ConfigurarClaudePage";

// Master — Tabelas
import Autenticacao2FAPage from "./pages/master/tabelas/Autenticacao2FAPage";
import ClassificacoesClientesPage from "./pages/master/tabelas/ClassificacoesClientesPage";
import ConexoesAtivasPage from "./pages/master/tabelas/ConexoesAtivasPage";
import GruposClientesPage from "./pages/master/tabelas/GruposClientesPage";
import IndicesCorrecaoPage from "./pages/master/tabelas/IndicesCorrecaoPage";
import MateriasPage from "./pages/master/tabelas/MateriasPage";
import TabelasCorrecaoPage from "./pages/master/tabelas/TabelasCorrecaoPage";
import TiposContatoPage from "./pages/master/tabelas/TiposContatoPage";
import TiposDocumentoPage from "./pages/master/tabelas/TiposDocumentoPage";
import TiposPerfilPage from "./pages/master/tabelas/TiposPerfilPage";
import TratamentosPage from "./pages/master/tabelas/TratamentosPage";
import ProfissoesPage from "./pages/master/tabelas/ProfissoesPage";
import RamosAtividadePage from "./pages/master/tabelas/RamosAtividadePage";
import MenuSistemaPage from "./pages/master/configuracoes/MenuSistemaPage";

// Tabelas genéricas
import AreasPage from "./pages/tabelas/AreasPage";
import AssuntosAtendimentoPage from "./pages/tabelas/AssuntosAtendimentoPage";
import AssuntosTarefasPage from "./pages/tabelas/AssuntosTarefasPage";
import CentrosCustosPage from "./pages/tabelas/CentrosCustosPage";
import CfopPage from "./pages/tabelas/CfopPage";
import ClasseProcessosPage from "./pages/tabelas/ClasseProcessosPage";
import ClassAdvogadosPage from "./pages/tabelas/ClassAdvogadosPage";
import ClassProcessosPage from "./pages/tabelas/ClassProcessosPage";
import ClassTarefasPage from "./pages/tabelas/ClassTarefasPage";
import ClassFinanceirasPage from "./pages/tabelas/ClassFinanceirasPage";
import CompromissosPrazosPage from "./pages/tabelas/CompromissosPrazosPage";
import CsosnPage from "./pages/tabelas/CsosnPage";
import CstCofinsPage from "./pages/tabelas/CstCofinsPage";
import CstIcmsPage from "./pages/tabelas/CstIcmsPage";
import CstIpiPage from "./pages/tabelas/CstIpiPage";
import CstPisPage from "./pages/tabelas/CstPisPage";
import EspecialidadesAdvPage from "./pages/tabelas/EspecialidadesAdvPage";
import FasesAcordoPage from "./pages/tabelas/FasesAcordoPage";
import FasesProcessoPage from "./pages/tabelas/FasesProcessoPage";
import HistoricoPadraoPage from "./pages/tabelas/HistoricoPadraoPage";
import InstrucoesPadronizadasPage from "./pages/tabelas/InstrucoesPadronizadasPage";
import ItensCobrancaPage from "./pages/tabelas/ItensCobrancaPage";
import JustCancelamentoPage from "./pages/tabelas/JustCancelamentoPage";
import JustInutilizacaoPage from "./pages/tabelas/JustInutilizacaoPage";
import NaturezaOperacaoPage from "./pages/tabelas/NaturezaOperacaoPage";
import ObjetoAcaoPage from "./pages/tabelas/ObjetoAcaoPage";
import ObsPadronizadaPage from "./pages/tabelas/ObsPadronizadaPage";
import OpcoesPagamentoPage from "./pages/tabelas/OpcoesPagamentoPage";
import OrgaoJulgadorPage from "./pages/tabelas/OrgaoJulgadorPage";
import OrigemMercadoriasPage from "./pages/tabelas/OrigemMercadoriasPage";
import QualificacoesPage from "./pages/tabelas/QualificacoesPage";
import RamosDireitoPage from "./pages/tabelas/RamosDireitoPage";
import RelatoresPage from "./pages/tabelas/RelatoresPage";
import SituacoesAcordoPage from "./pages/tabelas/SituacoesAcordoPage";
import SituacoesProcessoPage from "./pages/tabelas/SituacoesProcessoPage";
import TabelaHonorariosPage from "./pages/tabelas/TabelaHonorariosPage";
import TarefasFinanceirasPage from "./pages/tabelas/TarefasFinanceirasPage";
import TiposAcaoPage from "./pages/tabelas/TiposAcaoPage";
import TiposAbonoPage from "./pages/tabelas/TiposAbonoPage";
import TiposAtendimentoPage from "./pages/tabelas/TiposAtendimentoPage";
import TiposAudienciaPage from "./pages/tabelas/TiposAudienciaPage";
import TiposCobrancaPage from "./pages/tabelas/TiposCobrancaPage";
import SeriesNfePage from "./pages/tabelas/SeriesNfePage";
import TipoOperacaoPage from "./pages/tabelas/TipoOperacaoPage";
import TiposCompromissoPage from "./pages/tabelas/TiposCompromissoPage";
import TiposContratoPage from "./pages/tabelas/TiposContratoPage";
import TiposExecucaoPage from "./pages/tabelas/TiposExecucaoPage";
import TiposMovimentoPage from "./pages/tabelas/TiposMovimentoPage";
import TiposTarefaPage from "./pages/tabelas/TiposTarefaPage";
import TiposSentencaPage from "./pages/tabelas/TiposSentencaPage";

// Administrativo
import AgendaAtendimentoPage from "./pages/administrativo/AgendaAtendimentoPage";
import AgendaGeralPage from "./pages/administrativo/AgendaGeralPage";
import CalendarioPage from "./pages/administrativo/CalendarioPage";
import ConsultaCalendarioPage from "./pages/administrativo/ConsultaCalendarioPage";
import AgendaUnificadaPage from "./pages/administrativo/AgendaUnificadaPage";
import RegistroEventosPage from "./pages/administrativo/RegistroEventosPage";
import ConsultaAtendimentoPage from "./pages/administrativo/ConsultaAtendimentoPage";
import RegistroAtendimentoPage from "./pages/administrativo/RegistroAtendimentoPage";
import ConsultaBancoHorasPage from "./pages/administrativo/ConsultaBancoHorasPage";
import CronometrosPage from "./pages/administrativo/CronometrosPage";
import LancamentoAtividadesPage from "./pages/administrativo/LancamentoAtividadesPage";
import ConsultaTarefasPage from "./pages/administrativo/ConsultaTarefasPage";
import FluxoTarefasPage from "./pages/administrativo/FluxoTarefasPage";
import QuadroAtividadesPage from "./pages/administrativo/QuadroAtividadesPage";
import QuadroKanbanPage from "./pages/administrativo/QuadroKanbanPage";
import RegistroTarefasPage from "./pages/administrativo/RegistroTarefasPage";
import DocumentosDigitalizadosPage from "./pages/administrativo/DocumentosDigitalizadosPage";
import DocumentosRegistradosPage from "./pages/administrativo/DocumentosRegistradosPage";
import EditorDocumentosPage from "./pages/administrativo/EditorDocumentosPage";
import GeracaoImpressaoPage from "./pages/administrativo/GeracaoImpressaoPage";
import ConfiguracoesFolhaPage from "./pages/administrativo/ConfiguracoesFolhaPage";

// Financeiro — Receitas
import ConsultaReceitasPage from "./pages/financeiro/receitas/ConsultaReceitasPage";
import LancamentoReceitasPage from "./pages/financeiro/receitas/LancamentoReceitasPage";
import QuitacaoReceitasPage from "./pages/financeiro/receitas/QuitacaoReceitasPage";
import EstornosReceitasPage from "./pages/financeiro/receitas/EstornosReceitasPage";

// Financeiro — Despesas
import ConsultaDespesasPage from "./pages/financeiro/despesas/ConsultaDespesasPage";
import LancamentoDespesasPage from "./pages/financeiro/despesas/LancamentoDespesasPage";
import QuitacaoDespesasPage from "./pages/financeiro/despesas/QuitacaoDespesasPage";
import EstornosDespesasPage from "./pages/financeiro/despesas/EstornosDespesasPage";

// Financeiro — Contas
import MovimentacaoContasPage from "./pages/financeiro/contas/MovimentacaoContasPage";

// Financeiro — DRE e Fluxo de Caixa
import DrePage from "./pages/financeiro/dre/DrePage";
import FluxoCaixaPage from "./pages/financeiro/fluxo-caixa/FluxoCaixaPage";

// Financeiro — Rascunhos
import ConsultaRascunhosPage from "./pages/financeiro/rascunho/ConsultaRascunhosPage";
import LancamentoRascunhosPage from "./pages/financeiro/rascunho/LancamentoRascunhosPage";

// Financeiro — Contratos
import ConsultaContratosPage from "./pages/financeiro/contratos/ConsultaContratosPage";
import CadastroContratosPage from "./pages/financeiro/contratos/CadastroContratosPage";

// Financeiro — Configurações
import EmpresaAtivaPage from "./pages/financeiro/config/EmpresaAtivaPage";
import PadraoReceitasPage from "./pages/financeiro/config/PadraoReceitasPage";
import ConfigBoletosPage from "./pages/financeiro/config/ConfigBoletosPage";
import ConfigComissoesPage from "./pages/financeiro/config/ConfigComissoesPage";
import ConfigNfePage from "./pages/financeiro/config/ConfigNfePage";
import ConfigNfsePage from "./pages/financeiro/config/ConfigNfsePage";
import ConfigCobrancaPage from "./pages/financeiro/config/ConfigCobrancaPage";
import ModelosNotasPage from "./pages/financeiro/config/ModelosNotasPage";

// Financeiro — Boletos
import ArquivoRemessaPage from "./pages/financeiro/boletos/ArquivoRemessaPage";
import ArquivoRetornoPage from "./pages/financeiro/boletos/ArquivoRetornoPage";
import CadastroBoletosPage from "./pages/financeiro/boletos/CadastroBoletosPage";
import ConsultaBoletosPage from "./pages/financeiro/boletos/ConsultaBoletosPage";

// Financeiro — Comissões
import ConsultaComissoesPage from "./pages/financeiro/comissoes/ConsultaComissoesPage";
import ControleComissoesPage from "./pages/financeiro/comissoes/ControleComissoesPage";

// Financeiro — Conciliação Bancária
import ConciliacaoBancariaPage from "./pages/financeiro/contas/ConciliacaoBancariaPage";

// Financeiro — Títulos de Cobrança
import TitulosCobrancaPage from "./pages/financeiro/contratos/TitulosCobrancaPage";

// Financeiro — Propostas
import PropostasPage from "./pages/financeiro/propostas/PropostasPage";

// Financeiro — Estoque
import ConsultaEstoquePage from "./pages/financeiro/estoque/ConsultaEstoquePage";
import MovimentacaoEstoquePage from "./pages/financeiro/estoque/MovimentacaoEstoquePage";

// Financeiro — Gestão de Cobrança
import UnidadesCobrancaPage from "./pages/financeiro/gestao-cobranca/UnidadesCobrancaPage";
import ImportacaoExcelPage from "./pages/financeiro/gestao-cobranca/ImportacaoExcelPage";
import RegistrosCobrancaPage from "./pages/financeiro/gestao-cobranca/RegistrosCobrancaPage";
import RelatoriosCobrancaPage from "./pages/financeiro/gestao-cobranca/RelatoriosCobrancaPage";
import TextosNotificacaoPage from "./pages/financeiro/gestao-cobranca/TextosNotificacaoPage";

// Financeiro — NFS-e
import EnviarXmlContadorPage from "./pages/financeiro/nfse/EnviarXmlContadorPage";
import ImportacaoXmlPage from "./pages/financeiro/nfse/ImportacaoXmlPage";
import StatusServicoNfsePage from "./pages/financeiro/nfse/StatusServicoNfsePage";

// Fallback
import NotFound from "./pages/OtherPage/NotFound";
import EmDesenvolvimentoPage from "./pages/EmDesenvolvimentoPage";

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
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
            <Route path="*" element={<EmDesenvolvimentoPage />} />
          </Route>

          {/* Fallback para rotas fora do layout (login, reset-password não encontradas) */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
