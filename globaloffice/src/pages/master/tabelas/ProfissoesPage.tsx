import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const ProfissoesPage: React.FC = () => (
  <SimpleTableCrud
    title="Profissões"
    apiPath="/v1/tabelas/profissoes"
    itemLabel="Profissão"
  />
);

export default ProfissoesPage;
