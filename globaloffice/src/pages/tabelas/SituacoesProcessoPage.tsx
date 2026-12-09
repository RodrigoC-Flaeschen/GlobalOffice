import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const SituacoesProcessoPage: React.FC = () => (
  <SimpleTableCrud
    title="Situações do Processo"
    apiPath="/v1/tabelas/situacoes-processo"
    itemLabel="Situação"
    feminine
  />
);

export default SituacoesProcessoPage;
