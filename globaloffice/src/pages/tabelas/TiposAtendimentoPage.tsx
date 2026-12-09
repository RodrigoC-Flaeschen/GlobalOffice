import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposAtendimentoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Atendimento"
    apiPath="/v1/tabelas/tipos-atendimento"
    itemLabel="Tipo"
  />
);

export default TiposAtendimentoPage;
