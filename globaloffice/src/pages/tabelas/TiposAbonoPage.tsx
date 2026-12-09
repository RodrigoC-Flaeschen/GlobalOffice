import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposAbonoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Abono"
    apiPath="/v1/tabelas/tipos-abono"
    itemLabel="Tipo"
  />
);

export default TiposAbonoPage;
