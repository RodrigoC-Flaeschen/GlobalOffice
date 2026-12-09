import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ObjetoAcaoPage: React.FC = () => (
  <SimpleTableCrud
    title="Objeto da Ação"
    apiPath="/v1/tabelas/objeto-acao"
    itemLabel="Objeto"
  />
);

export default ObjetoAcaoPage;
