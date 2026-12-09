import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const AssuntosTarefasPage: React.FC = () => (
  <SimpleTableCrud
    title="Assuntos de Tarefas"
    apiPath="/v1/tabelas/assuntos-tarefas"
    itemLabel="Assunto"
  />
);

export default AssuntosTarefasPage;
