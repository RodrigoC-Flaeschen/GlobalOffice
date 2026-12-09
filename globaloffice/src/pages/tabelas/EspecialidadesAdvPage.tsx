import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const EspecialidadesAdvPage: React.FC = () => (
  <SimpleTableCrud
    title="Especialidades de Advogados"
    apiPath="/v1/tabelas/especialidades-advogados"
    itemLabel="Especialidade"
    feminine
  />
);

export default EspecialidadesAdvPage;
