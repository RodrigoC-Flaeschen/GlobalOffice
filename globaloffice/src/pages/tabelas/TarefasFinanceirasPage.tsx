import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TarefasFinanceirasPage: React.FC = () => (
  <SimpleTableCrud
    title="Tarefas Financeiras"
    apiPath="/v1/tabelas/tarefas-financeiras"
    itemLabel="Tarefa"
    feminine
  />
);

export default TarefasFinanceirasPage;
