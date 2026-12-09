import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const OpcoesPagamentoPage: React.FC = () => (
  <SimpleTableCrud
    title="Opções de Pagamento"
    apiPath="/v1/tabelas/opcoes-pagamento"
    itemLabel="Opção"
    feminine
  />
);

export default OpcoesPagamentoPage;
