import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const AreasPage: React.FC = () => (
  <SimpleTableCrud
    title="Áreas"
    apiPath="/v1/tabelas/areas"
    itemLabel="Área"
    feminine
  />
);

export default AreasPage;
