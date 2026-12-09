import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposContratoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Contrato"
    apiPath="/v1/tabelas/tipos-contrato"
    itemLabel="Tipo"
  />
);

export default TiposContratoPage;
