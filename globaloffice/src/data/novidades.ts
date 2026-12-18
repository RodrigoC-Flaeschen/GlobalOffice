/*
 * Histórico de atualizações mostrado na janela "Novidades" do topo. A versão mais nova
 * vem primeiro; ao publicar uma versão, inclua um item no começo da lista.
 */
export interface Versao {
  versao: string;
  data: string; // AAAA-MM-DD
  itens: string[];
}

export const NOVIDADES: Versao[] = [
  {
    versao: "2026.12.18",
    data: "2026-12-18",
    itens: [
      "Ajuda on-line: botão \"?\" no topo para tirar dúvidas escrevendo ou falando, com resposta que pode ser ouvida.",
      "Global Chat: converse com os usuários do escritório pelo botão de conversa no topo.",
      "Empresas: quadro societário com e-mail das publicações do DJEN.",
      "Agenda: link da reunião virtual e botão \"Criar no ZOOM\" (Configurações > Configurar ZOOM).",
      "Boletos: alterar o valor pede a autorização de um gerente.",
      "Configurações > Configurar ASAAS: cadastro dos planos de cobrança por módulo e modalidade.",
    ],
  },
  {
    versao: "2026.12.17",
    data: "2026-12-17",
    itens: [
      "Painel do gestor em Administrativo > Controladoria: o dia, alertas e indicadores.",
      "CRM (módulo exclusivo): leads, funil, mensagens padrão e formulário do site.",
      "Sininho de notificações no topo.",
      "Controle de ponto: registrar ponto no topo, grade de horários, ajustes e folha de ponto.",
      "NFS-e com os campos da reforma tributária (IBS/CBS).",
      "Controle de acesso, trocar executor em Usuários e encerrar contrato.",
    ],
  },
];
