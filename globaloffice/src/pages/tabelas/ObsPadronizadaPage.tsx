import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ObsPadronizadaPage: React.FC = () => (
  <SimpleTableCrud
    title="Observação Padronizada"
    apiPath="/v1/tabelas/obs-padronizada"
    itemLabel="Observação"
    feminine
  />
);

export default ObsPadronizadaPage;
