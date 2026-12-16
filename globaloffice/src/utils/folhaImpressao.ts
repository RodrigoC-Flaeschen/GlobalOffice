/*
 * Folha de impressão dos documentos (Geração para impressão e Gerar petição): página A4
 * com cabeçalho, rodapé e marca d'água da Configuração de folha. O resultado passa por
 * htmlSeguro antes de ir para o iframe.
 */
export interface FolhaConfig {
  marcaDagua?: string | null;
  marcaDaguaImg?: string | null;
  cabecalho?: string | null;
  cabecalhoImg?: string | null;
  rodape?: string | null;
  rodapeImg?: string | null;
}

export function montarFolha(corpo: string, cfg?: FolhaConfig | null): string {
  const marcaDagua = cfg?.marcaDagua ?? "";
  const marcaDaguaImg = cfg?.marcaDaguaImg ?? "";
  const cabecalho = cfg?.cabecalho ?? "";
  const cabecalhoImg = cfg?.cabecalhoImg ?? "";
  const rodape = cfg?.rodape ?? "";
  const rodapeImg = cfg?.rodapeImg ?? "";
  const temCabecalho = cabecalho || cabecalhoImg;
  const temRodape = rodape || rodapeImg;
  const temMarca = marcaDagua || marcaDaguaImg;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title></title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 12pt; margin: 2cm; color: #000; background: #fff; position: relative;
      ${temCabecalho ? "margin-top: 3.5cm;" : ""}
      ${temRodape ? "margin-bottom: 3.5cm;" : ""}
    }
    ${temMarca ? `
    .marca-dagua {
      position: fixed;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none; z-index: 0; user-select: none;
      opacity: 0.08;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      text-align: center;
    }
    .marca-dagua span { font-size: 18em; color: #000; white-space: nowrap; display: block; }
    .marca-dagua img { max-width: 90vw; max-height: 90vh; object-fit: contain; display: block; }
    ` : ""}
    ${temCabecalho ? `
    .cabecalho {
      position: fixed; top: 0; left: 0; right: 0;
      height: 2.8cm; padding: 0.3cm 2cm;
      border-bottom: 1px solid #ccc;
      font-size: 9pt; color: #555;
      display: flex; align-items: center; justify-content: flex-start; gap: 12px;
      text-align: left;
      background: #fff;
    }
    .cabecalho img { max-height: 2.2cm; object-fit: contain; }
    .cabecalho span { white-space: pre-wrap; }
    ` : ""}
    ${temRodape ? `
    .rodape {
      position: fixed; bottom: 0; left: 0; right: 0;
      height: 2.8cm; padding: 0.3cm 2cm;
      border-top: 1px solid #ccc;
      font-size: 9pt; color: #555;
      display: flex; align-items: center; justify-content: flex-start; gap: 12px;
      text-align: left;
      background: #fff;
    }
    .rodape img { max-height: 2.2cm; object-fit: contain; }
    .rodape span { white-space: pre-wrap; }
    ` : ""}
    @media print {
      body { margin: 2cm; ${temCabecalho ? "margin-top: 3.5cm;" : ""} ${temRodape ? "margin-bottom: 3.5cm;" : ""} }
    }
  </style>
</head>
<body>
  ${temMarca ? `<div class="marca-dagua">${marcaDaguaImg ? `<img src="${marcaDaguaImg}" alt="" />` : ""}${marcaDagua ? `<span>${marcaDagua}</span>` : ""}</div>` : ""}
  ${temCabecalho ? `<div class="cabecalho">${cabecalhoImg ? `<img src="${cabecalhoImg}" alt="" />` : ""}${cabecalho ? `<span>${cabecalho}</span>` : ""}</div>` : ""}
  ${temRodape ? `<div class="rodape">${rodapeImg ? `<img src="${rodapeImg}" alt="" />` : ""}${rodape ? `<span>${rodape}</span>` : ""}</div>` : ""}
  ${corpo}
</body>
</html>`;
}
