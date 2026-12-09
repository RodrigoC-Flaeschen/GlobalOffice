import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposAcaoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Ação"
    apiPath="/v1/tabelas/tipos-acao"
    itemLabel="Tipo"
  />
);

export default TiposAcaoPage;
