/**
 * Os 4 diferenciais da Qualidata Informática.
 * Usados na Home (seção Differentials) e na página /sobre.
 */

export type Differential = {
  id: string;
  title: string;
  description: string;
  icon: string; // nome do ícone como string para renderização via SVG inline
};

export const differentials: Differential[] = [
  {
    id: "resultados",
    title: "Foco em Resultados",
    description:
      "Soluções pensadas para gerar produtividade real no dia a dia jurídico. Menos retrabalho, mais tempo para o que importa: seus clientes e casos.",
    icon: "target",
  },
  {
    id: "seguranca",
    title: "Segurança e Confiança",
    description:
      "Tecnologia avançada para proteger o que importa. Seus dados e os de seus clientes tratados com o mais alto padrão de segurança e sigilo profissional.",
    icon: "shield",
  },
  {
    id: "agilidade",
    title: "Agilidade",
    description:
      "Processos mais rápidos, decisões melhores. Automatize tarefas repetitivas e tenha controle total dos prazos, audiências e movimentações em tempo real.",
    icon: "bolt",
  },
  {
    id: "inteligencia",
    title: "Inteligência",
    description:
      "Informações estratégicas para você ir além. Relatórios, dashboards e indicadores que transformam dados em decisões mais precisas e resultados superiores.",
    icon: "chart",
  },
];
