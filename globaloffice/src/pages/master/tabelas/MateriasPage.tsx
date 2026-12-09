/*
 * MateriasPage — tabela de matérias
 * Rota: /tabelas/materias
 */

import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const MateriasPage: React.FC = () => (
  <SimpleTableCrud
    title="Matérias"
    apiPath="/v1/tabelas/materias"
    itemLabel="Matéria"
  />
);

export default MateriasPage;
