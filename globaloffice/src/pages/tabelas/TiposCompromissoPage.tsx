import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposCompromissoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Compromisso"
    apiPath="/v1/tabelas/tipos-compromisso"
    itemLabel="Tipo"
  />
);

export default TiposCompromissoPage;
