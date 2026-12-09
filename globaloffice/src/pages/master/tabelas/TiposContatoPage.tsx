/*
 * TiposContatoPage — tabela de tipos de contato
 * Rota: /tabelas/tipos-contato
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const TiposContatoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Contato"
    apiPath="/v1/tabelas/tipos-contato"
    itemLabel="Tipo de Contato"
  />
);

export default TiposContatoPage;
