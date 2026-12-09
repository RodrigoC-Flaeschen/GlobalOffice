import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const FasesProcessoPage: React.FC = () => (
  <SimpleTableCrud
    title="Fases de Processo"
    apiPath="/v1/tabelas/fases-processo"
    itemLabel="Fase"
    feminine
  />
);

export default FasesProcessoPage;
