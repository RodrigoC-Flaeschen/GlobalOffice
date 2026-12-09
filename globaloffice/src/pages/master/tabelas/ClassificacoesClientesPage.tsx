/*
 * ClassificacoesClientesPage — tabela de classificações de clientes
 * Rota: /tabelas/class-clientes
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const ClassificacoesClientesPage: React.FC = () => (
  <SimpleTableCrud
    title="Classificações de Clientes"
    apiPath="/v1/tabelas/classificacoes-clientes"
    itemLabel="Classificação"
    feminine
  />
);

export default ClassificacoesClientesPage;
