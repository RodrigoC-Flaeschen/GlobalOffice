/*
 * GruposClientesPage — tabela de grupos de clientes
 * Rota: /tabelas/grupos-clientes
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const GruposClientesPage: React.FC = () => (
  <SimpleTableCrud
    title="Grupos de Clientes"
    apiPath="/v1/tabelas/grupos-clientes"
    itemLabel="Grupo"
  />
);

export default GruposClientesPage;
