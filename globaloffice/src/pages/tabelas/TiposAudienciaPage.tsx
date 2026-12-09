import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposAudienciaPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Audiência"
    apiPath="/v1/tabelas/tipos-audiencia"
    itemLabel="Tipo"
  />
);

export default TiposAudienciaPage;
