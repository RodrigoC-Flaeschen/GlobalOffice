/*
 * Recursos que a Qualidata liga por cliente, dentro de um módulo contratado, na área
 * "Módulos exclusivos" do contrato do cliente. Cada um vira uma linha em tenant_features
 * e é o mesmo código usado por @RequireFeature e pelo featureKey do menu.
 */
import { ModuleCode } from './entities/tenant-module.entity';

export interface RecursoExclusivo {
  featureKey: string;
  moduleCode: ModuleCode;
  nome: string;
  descricao: string;
}

export const RECURSOS_EXCLUSIVOS: readonly RecursoExclusivo[] = [
  {
    featureKey: 'cobrancas',
    moduleCode: ModuleCode.JURIDICO,
    nome: 'Cobranças/Execuções',
    descricao: 'Cadastro e consulta de devedores e geração de petições',
  },
  {
    featureKey: 'gestao-cobranca',
    moduleCode: ModuleCode.FINANCEIRO,
    nome: 'Gestão de Cobrança',
    descricao: 'Unidades, importação Excel, registros, relatórios e textos de notificação da cobrança',
  },
  {
    featureKey: 'crm',
    moduleCode: ModuleCode.ADMINISTRATIVO,
    nome: 'CRM',
    descricao: 'Leads, funil de vendas, histórico de contatos e mensagens padrão por WhatsApp e e-mail',
  },
];
