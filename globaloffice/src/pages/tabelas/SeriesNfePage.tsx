import React from "react";
import { SimpleTableCrud } from "../../components/master/SimpleTableCrud";

const SeriesNfePage: React.FC = () => (
  <SimpleTableCrud
    title="Séries de NFe"
    apiPath="/v1/tabelas/series-nfe"
    itemLabel="Série"
  />
);

export default SeriesNfePage;
