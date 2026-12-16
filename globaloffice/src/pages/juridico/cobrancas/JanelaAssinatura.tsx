/*
 * Assinatura desenhada na tela (dedo, caneta ou mouse) para o Gerar petição.
 * Confirmar devolve a imagem (PNG) que entra no fim do documento.
 */
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { iconBtnCls, modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls } from "../../../styles/form";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";

export function JanelaAssinatura({ aoFechar, aoConfirmar }: { aoFechar: () => void; aoConfirmar: (png: string) => void }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [vazia, setVazia] = useState(true);

  const ponto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };
  const comecar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    desenhando.current = true;
    const { x, y } = ponto(e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!desenhando.current) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = ponto(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setVazia(false);
  };
  const apagar = () => {
    const c = tela.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setVazia(true);
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-2xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Assinar documento</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-2">
          <p className="text-sm text-gray-600 dark:text-gray-300">Assine no quadro abaixo com o dedo, a caneta ou o mouse.</p>
          <canvas
            ref={tela}
            width={600}
            height={200}
            aria-label="Quadro da assinatura"
            className="w-full rounded-lg border border-dashed border-gray-300 dark:border-gray-600 bg-white touch-none cursor-crosshair"
            onPointerDown={comecar}
            onPointerMove={mover}
            onPointerUp={() => { desenhando.current = false; }}
            onPointerLeave={() => { desenhando.current = false; }}
          />
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="discreto" onClick={apagar}>Apagar</Botao>
          <Botao type="button" disabled={vazia} onClick={() => tela.current && aoConfirmar(tela.current.toDataURL("image/png"))}>Confirmar</Botao>
        </div>
      </div>
    </Janela>
  );
}
