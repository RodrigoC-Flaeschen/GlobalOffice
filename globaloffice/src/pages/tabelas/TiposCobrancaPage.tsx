import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposCobrancaPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Cobrança"
    apiPath="/v1/tabelas/tipos-cobranca"
    itemLabel="Tipo"
  />
);

export default TiposCobrancaPage;
