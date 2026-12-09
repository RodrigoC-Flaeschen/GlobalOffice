import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const JustCancelamentoPage: React.FC = () => (
  <SimpleTableCrud
    title="Justif. de Cancelamento"
    apiPath="/v1/tabelas/just-cancelamento"
    itemLabel="Justificativa"
    feminine
  />
);

export default JustCancelamentoPage;
