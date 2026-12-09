import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const QualificacoesPage: React.FC = () => (
  <SimpleTableCrud
    title="Qualificações"
    apiPath="/v1/tabelas/qualificacoes"
    itemLabel="Qualificação"
    feminine
  />
);

export default QualificacoesPage;
