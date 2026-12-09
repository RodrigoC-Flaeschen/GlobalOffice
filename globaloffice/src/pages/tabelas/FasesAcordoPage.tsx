import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const FasesAcordoPage: React.FC = () => (
  <SimpleTableCrud
    title="Fases do Acordo"
    apiPath="/v1/tabelas/fases-acordo"
    itemLabel="Fase"
    feminine
  />
);

export default FasesAcordoPage;
