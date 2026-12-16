/*
 * Campo que procura um registro enquanto a pessoa digita (cliente, foro, advogado...).
 * Mostra até 10 sugestões; setas e Enter escolhem, Esc fecha. O X limpa a escolha.
 *
 *   <CampoBusca id="processo-foro" rotulo="Foro" valor={foro} aoEscolher={setForo}
 *     buscar={(t) => api.get("/v1/juridico/foros", { params: { busca: t, limit: 10 } })...} />
 */
import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { inputCls, labelCls } from "../../styles/form";
import { cn } from "../../utils";

export interface OpcaoBusca {
  id: number | string;
  texto: string;
  /** Linha menor abaixo do texto (CPF, OAB, UF...). */
  detalhe?: string | null;
}

interface Props {
  id: string;
  rotulo: string;
  valor: OpcaoBusca | null;
  aoEscolher: (opcao: OpcaoBusca | null) => void;
  buscar: (termo: string) => Promise<OpcaoBusca[]>;
  placeholder?: string;
  /** Letras mínimas para começar a procurar. */
  minimo?: number;
  className?: string;
  desabilitado?: boolean;
  /** Atributos extras do campo (ex.: os de useErrosCampos). */
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
}

export function CampoBusca({ id, rotulo, valor, aoEscolher, buscar, placeholder = "Digite para procurar...", minimo = 2, className, desabilitado, inputProps }: Props) {
  const [texto, setTexto] = useState(valor?.texto ?? "");
  const [opcoes, setOpcoes] = useState<OpcaoBusca[]>([]);
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const [procurando, setProcurando] = useState(false);
  const listaId = useId();
  const pedido = useRef(0);

  // Escolha vinda de fora (ex.: ao abrir um registro para editar).
  useEffect(() => { setTexto(valor?.texto ?? ""); }, [valor?.id, valor?.texto]);

  useEffect(() => {
    if (!aberto) return;
    const termo = texto.trim();
    if (termo.length < minimo || termo === valor?.texto) { setOpcoes([]); return; }
    const meu = ++pedido.current;
    setProcurando(true);
    const t = setTimeout(() => {
      buscar(termo)
        .then((r) => { if (meu === pedido.current) { setOpcoes(r.slice(0, 10)); setAtivo(0); } })
        .catch(() => { if (meu === pedido.current) setOpcoes([]); })
        .finally(() => { if (meu === pedido.current) setProcurando(false); });
    }, 300);
    return () => clearTimeout(t);
  }, [texto, aberto, minimo, buscar, valor?.texto]);

  const escolher = (o: OpcaoBusca) => {
    aoEscolher(o);
    setTexto(o.texto);
    setAberto(false);
  };

  const teclas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAberto(true); setAtivo((a) => Math.min(a + 1, opcoes.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && aberto && opcoes[ativo]) { e.preventDefault(); escolher(opcoes[ativo]); }
    else if (e.key === "Escape" && aberto) { e.stopPropagation(); setAberto(false); }
  };

  const mostrarLista = aberto && texto.trim().length >= minimo && texto.trim() !== valor?.texto;

  return (
    <div className={cn("relative", className)}>
      <label htmlFor={id} className={labelCls}>{rotulo}</label>
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" aria-hidden="true" />
        <input
          id={id}
          role="combobox"
          aria-expanded={mostrarLista}
          aria-controls={listaId}
          aria-autocomplete="list"
          aria-activedescendant={mostrarLista && opcoes[ativo] ? `${listaId}-${ativo}` : undefined}
          autoComplete="off"
          disabled={desabilitado}
          placeholder={placeholder}
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setAberto(true); if (valor) aoEscolher(null); }}
          onFocus={() => setAberto(true)}
          onBlur={() => setTimeout(() => setAberto(false), 150)}
          onKeyDown={teclas}
          {...inputProps}
          className={cn(inputProps?.className ?? inputCls, "pl-8 pr-8")}
        />
        {procurando && mostrarLista ? (
          <Loader2 size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-gray-400" aria-hidden="true" />
        ) : (texto && !desabilitado) ? (
          <button type="button" aria-label={`Limpar ${rotulo}`} onClick={() => { setTexto(""); aoEscolher(null); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        ) : null}
      </div>
      {mostrarLista && (
        <ul id={listaId} role="listbox" aria-label={rotulo} className="absolute z-30 mt-1 w-full max-h-64 overflow-auto rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-lg text-sm">
          {opcoes.length === 0 ? (
            <li className="px-3 py-2 text-gray-500 dark:text-gray-400">{procurando ? "Procurando..." : "Nada encontrado."}</li>
          ) : opcoes.map((o, i) => (
            <li
              key={o.id}
              id={`${listaId}-${i}`}
              role="option"
              aria-selected={i === ativo}
              onMouseDown={(e) => { e.preventDefault(); escolher(o); }}
              onMouseEnter={() => setAtivo(i)}
              className={cn("px-3 py-2 cursor-pointer", i === ativo ? "bg-brand-50 dark:bg-brand-500/10" : "")}
            >
              <span className="text-gray-800 dark:text-gray-100">{o.texto}</span>
              {o.detalhe && <span className="block text-2xs text-gray-500 dark:text-gray-400">{o.detalhe}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
