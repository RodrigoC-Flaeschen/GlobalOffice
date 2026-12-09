import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const InstrucoesPadronizadasPage: React.FC = () => (
  <SimpleTableCrud
    title="Instruções Padronizadas"
    apiPath="/v1/tabelas/instrucoes-padronizadas"
    itemLabel="Instrução"
    feminine
  />
);

export default InstrucoesPadronizadasPage;
