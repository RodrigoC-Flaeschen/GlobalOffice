/**
 * Funcionalidades do Global Office Web.
 * Usado nas páginas Home (ProductHighlight) e /sistemas (SystemsContent).
 */

export type SystemFeature = {
  id: string;
  title: string;
  description: string;
};

export const globalOfficeFeatures: SystemFeature[] = [
  {
    id: "processos",
    title: "Gestão de Processos",
    description:
      "Acompanhe todos os processos do escritório em um único painel. Controle andamentos, documentos e responsáveis com facilidade.",
  },
  {
    id: "publicacoes",
    title: "Captura de Publicações",
    description:
      "Integração automática com os Diários Oficiais. Novas publicações são capturadas e associadas ao processo correspondente sem intervenção manual.",
  },
  {
    id: "movimentacoes",
    title: "Automação de Movimentações",
    description:
      "Movimentações processuais registradas automaticamente, com alertas e notificações para a equipe responsável por cada caso.",
  },
  {
    id: "agenda",
    title: "Agenda Inteligente",
    description:
      "Gerenciamento de audiências, prazos e compromissos com alertas antecipados. Nunca mais perca um prazo importante.",
  },
  {
    id: "crm",
    title: "CRM Jurídico",
    description:
      "Gestão completa de clientes e contatos, com histórico de atendimento, documentos e linha do tempo de cada relacionamento.",
  },
  {
    id: "financeiro",
    title: "Gestão Financeira",
    description:
      "Controle de honorários, despesas, recebimentos e fluxo de caixa do escritório em um ambiente integrado ao módulo processual.",
  },
  {
    id: "contratos",
    title: "Contratos e Honorários",
    description:
      "Emissão de contratos de prestação de serviços, controle de tabela de honorários e gestão de acordos de êxito.",
  },
  {
    id: "documentos",
    title: "Gestão Documental",
    description:
      "Repositório centralizado para todos os documentos do escritório, com versionamento, categorização e busca avançada.",
  },
  {
    id: "relatorios",
    title: "Relatórios e Indicadores",
    description:
      "Dashboards com métricas estratégicas: processos ativos, produtividade da equipe, recebimentos e muito mais — para decisões baseadas em dados.",
  },
  {
    id: "seguranca",
    title: "Segurança e Conformidade",
    description:
      "Controle de acesso por perfil, log de auditoria, backup automático e conformidade com LGPD e normas do Conselho Federal da OAB.",
  },
];
