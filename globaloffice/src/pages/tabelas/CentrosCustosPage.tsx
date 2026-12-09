import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const CentrosCustosPage: React.FC = () => (
  <SimpleTableCrud
    title="Centros de Custos"
    apiPath="/v1/tabelas/centros-custos"
    itemLabel="Centro de Custo"
  />
);

export default CentrosCustosPage;
