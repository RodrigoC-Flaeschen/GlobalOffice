import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ClasseProcessosPage: React.FC = () => (
  <SimpleTableCrud
    title="Classe de Processos"
    apiPath="/v1/tabelas/classe-processos"
    itemLabel="Classe"
    feminine
  />
);

export default ClasseProcessosPage;
