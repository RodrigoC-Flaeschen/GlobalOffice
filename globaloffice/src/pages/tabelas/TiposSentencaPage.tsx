import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposSentencaPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Sentença"
    apiPath="/v1/tabelas/tipos-sentenca"
    itemLabel="Tipo"
  />
);

export default TiposSentencaPage;
