import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const ItensCobrancaPage: React.FC = () => (
  <SimpleTableCrud
    title="Itens para Cobrança"
    apiPath="/v1/tabelas/itens-cobranca"
    itemLabel="Item"
  />
);

export default ItensCobrancaPage;
