import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ClassAdvogadosPage: React.FC = () => (
  <SimpleTableCrud
    title="Classif. de Advogados"
    apiPath="/v1/tabelas/class-advogados"
    itemLabel="Classificação"
    feminine
  />
);

export default ClassAdvogadosPage;
