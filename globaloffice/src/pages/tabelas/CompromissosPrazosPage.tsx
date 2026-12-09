import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const CompromissosPrazosPage: React.FC = () => (
  <SimpleTableCrud
    title="Compromissos de Prazos"
    apiPath="/v1/tabelas/compromissos-prazos"
    itemLabel="Compromisso"
  />
);

export default CompromissosPrazosPage;
