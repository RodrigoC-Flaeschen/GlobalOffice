import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const SituacoesAcordoPage: React.FC = () => (
  <SimpleTableCrud
    title="Situações do Acordo"
    apiPath="/v1/tabelas/situacoes-acordo"
    itemLabel="Situação"
    feminine
  />
);

export default SituacoesAcordoPage;
