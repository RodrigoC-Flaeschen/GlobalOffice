import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ClassFinanceirasPage: React.FC = () => (
  <SimpleTableCrud
    title="Classif. Financeiras"
    apiPath="/v1/tabelas/class-financeiras"
    itemLabel="Classificação"
    feminine
  />
);

export default ClassFinanceirasPage;
