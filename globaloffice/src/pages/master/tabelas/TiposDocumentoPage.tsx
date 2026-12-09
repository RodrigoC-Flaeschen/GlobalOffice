/*
 * TiposDocumentoPage — tabela de tipos de documento
 * Rota: /tabelas/tipos-documento
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const TiposDocumentoPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Documento"
    apiPath="/v1/tabelas/tipos-documentos"
    itemLabel="Tipo de Documento"
  />
);

export default TiposDocumentoPage;
