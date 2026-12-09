import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const JustInutilizacaoPage: React.FC = () => (
  <SimpleTableCrud
    title="Justif. de Inutilização"
    apiPath="/v1/tabelas/just-inutilizacao"
    itemLabel="Justificativa"
    feminine
  />
);

export default JustInutilizacaoPage;
