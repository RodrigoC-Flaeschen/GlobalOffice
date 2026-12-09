import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ClassTarefasPage: React.FC = () => (
  <SimpleTableCrud
    title="Classif. de Tarefas"
    apiPath="/v1/tabelas/class-tarefas"
    itemLabel="Classificação"
    feminine
  />
);

export default ClassTarefasPage;
