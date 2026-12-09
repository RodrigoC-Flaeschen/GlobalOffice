import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const RelatoresPage: React.FC = () => (
  <SimpleTableCrud
    title="Relatores"
    apiPath="/v1/tabelas/relatores"
    itemLabel="Relator"
  />
);

export default RelatoresPage;
