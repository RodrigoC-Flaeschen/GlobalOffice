import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const RamosDireitoPage: React.FC = () => (
  <SimpleTableCrud
    title="Ramos do Direito"
    apiPath="/v1/tabelas/ramos-direito"
    itemLabel="Ramo"
  />
);

export default RamosDireitoPage;
