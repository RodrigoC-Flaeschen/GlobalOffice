import React from "react";
import { SimpleTableCrud } from "../../../components/master/SimpleTableCrud";

const RamosAtividadePage: React.FC = () => (
  <SimpleTableCrud
    title="Ramos da Atividade"
    apiPath="/v1/tabelas/ramos-atividade"
    itemLabel="Ramo da Atividade"
    feminine
  />
);

export default RamosAtividadePage;
