import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const TiposTarefaPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Tarefa"
    apiPath="/v1/tabelas/tipos-tarefa"
    itemLabel="Tipo"
  />
);

export default TiposTarefaPage;
