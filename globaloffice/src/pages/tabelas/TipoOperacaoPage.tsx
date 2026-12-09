import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TipoOperacaoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipo de Operação"
    apiPath="/v1/tabelas/tipo-operacao"
    itemLabel="Tipo de Operação"
  />
);

export default TipoOperacaoPage;
