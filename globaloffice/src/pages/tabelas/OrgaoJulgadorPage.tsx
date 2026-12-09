import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const OrgaoJulgadorPage: React.FC = () => (
  <SimpleTableCrud
    title="Órgão Julgador"
    apiPath="/v1/tabelas/orgao-julgador"
    itemLabel="Órgão"
  />
);

export default OrgaoJulgadorPage;
