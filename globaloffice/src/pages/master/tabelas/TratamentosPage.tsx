/*
 * TratamentosPage — tabela de tratamentos
 * Rota: /tabelas/tratamentos
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const TratamentosPage: React.FC = () => (
  <SimpleTableCrud
    title="Tratamentos"
    apiPath="/v1/tabelas/tratamentos"
    itemLabel="Tratamento"
  />
);

export default TratamentosPage;
