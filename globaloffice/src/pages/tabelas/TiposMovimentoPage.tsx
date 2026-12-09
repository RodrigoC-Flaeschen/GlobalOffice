import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposMovimentoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Movimento"
    apiPath="/v1/tabelas/tipos-movimento"
    itemLabel="Tipo"
  />
);

export default TiposMovimentoPage;
