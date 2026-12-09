import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposExecucaoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Execução"
    apiPath="/v1/tabelas/tipos-execucao"
    itemLabel="Tipo"
  />
);

export default TiposExecucaoPage;
