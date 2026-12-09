import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ClassProcessosPage: React.FC = () => (
  <SimpleTableCrud
    title="Classif. de Processos"
    apiPath="/v1/tabelas/class-processos"
    itemLabel="Classificação"
    feminine
  />
);

export default ClassProcessosPage;
