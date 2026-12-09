/*
 * TiposPerfilPage — tabela de tipos de perfil do usuário
 * Rota: /tabelas/tipos-perfil
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const TiposPerfilPage: React.FC = () => (
  <SimpleTableCrud
    title="Tipos de Perfil do Usuário"
    apiPath="/v1/tabelas/tipos-perfil"
    itemLabel="Tipo de Perfil"
  />
);

export default TiposPerfilPage;
