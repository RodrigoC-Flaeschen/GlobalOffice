import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const HistoricoPadraoPage: React.FC = () => (
  <SimpleTableCrud
    title="Histórico Padrão"
    apiPath="/v1/tabelas/historico-padrao"
    itemLabel="Histórico"
  />
);

export default HistoricoPadraoPage;
