/*
 * Busca rápida do topo: acha telas do menu (só as liberadas para o usuário) e,
 * para quem tem o Cadastro de Pessoas, clientes pelo nome.
 *
 * Atalho: Ctrl+K (ou ⌘K no Mac). Setas escolhem, Enter abre, Esc fecha.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { FileText, Search, User } from "lucide-react";
import { useMenu } from "../hooks/useMenu";
import { normalizar, telasDoMenu } from "../utils/menu";
import { api } from "../services/api";

const CAMINHO_PESSOAS = "/cadastros/pessoas";
const MAX_TELAS = 7;
const MAX_PESSOAS = 5;

interface Resultado {
  tipo: "tela" | "pessoa";
  id: string;
  rotulo: string;
  detalhe: string;
  abrir: () => void;
}

interface PessoaResumo {
  id: number;
  nome: string;
  cpfCnpj?: string | null;
}

export default function BuscaRapida() {
  const navigate = useNavigate();
  const { menu } = useMenu();
  const telas = useMemo(() => telasDoMenu(menu), [menu]);
  const podeVerPessoas = telas.some((t) => t.caminho === CAMINHO_PESSOAS);

  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const [pessoas, setPessoas] = useState<PessoaResumo[]>([]);
  const [buscandoPessoas, setBuscandoPessoas] = useState(false);
  const campoRef = useRef<HTMLInputElement>(null);
  const caixaRef = useRef<HTMLDivElement>(null);
  const idLista = useId();

  // Ctrl+K / ⌘K leva o cursor para a busca, de qualquer tela.
  useEffect(() => {
    const atalho = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        campoRef.current?.focus();
        campoRef.current?.select();
        setAberto(true);
      }
    };
    document.addEventListener("keydown", atalho);
    return () => document.removeEventListener("keydown", atalho);
  }, []);

  // Fecha ao clicar fora.
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!caixaRef.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  // Pessoas: só a partir de 3 letras, esperando a pessoa parar de digitar.
  const termo = texto.trim();
  useEffect(() => {
    if (!podeVerPessoas || termo.length < 3) {
      setPessoas([]);
      setBuscandoPessoas(false);
      return;
    }
    setBuscandoPessoas(true);
    let cancelado = false;
    const espera = setTimeout(() => {
      api
        .get("/v1/pessoas", { params: { nome: termo, limit: MAX_PESSOAS } })
        .then((r) => {
          const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
          if (!cancelado) setPessoas((lista as PessoaResumo[]).slice(0, MAX_PESSOAS));
        })
        .catch(() => !cancelado && setPessoas([]))
        .finally(() => !cancelado && setBuscandoPessoas(false));
    }, 300);
    return () => {
      cancelado = true;
      clearTimeout(espera);
    };
  }, [termo, podeVerPessoas]);

  const fechar = () => {
    setAberto(false);
    setTexto("");
    campoRef.current?.blur();
  };

  const resultados: Resultado[] = useMemo(() => {
    if (!termo) return [];
    const busca = normalizar(termo);
    const achadas = telas
      .filter((t) => normalizar(`${t.rotulo} ${t.trilha}`).includes(busca))
      .sort((a, b) => Number(!normalizar(a.rotulo).startsWith(busca)) - Number(!normalizar(b.rotulo).startsWith(busca)))
      .slice(0, MAX_TELAS)
      .map<Resultado>((t) => ({
        tipo: "tela",
        id: `tela-${t.caminho}`,
        rotulo: t.rotulo,
        detalhe: t.trilha,
        abrir: () => navigate(t.caminho),
      }));
    const clientes = pessoas.map<Resultado>((p) => ({
      tipo: "pessoa",
      id: `pessoa-${p.id}`,
      rotulo: p.nome,
      detalhe: p.cpfCnpj ? `Cadastro de Pessoas · ${p.cpfCnpj}` : "Cadastro de Pessoas",
      abrir: () => navigate(CAMINHO_PESSOAS, { state: { abrirPessoaId: p.id } }),
    }));
    return [...achadas, ...clientes];
  }, [termo, telas, pessoas, navigate]);

  useEffect(() => setAtivo(0), [termo]);

  const escolher = (r: Resultado | undefined) => {
    if (!r) return;
    r.abrir();
    fechar();
  };

  const teclas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAberto(true);
      setAtivo((i) => Math.min(i + 1, resultados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAtivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      escolher(resultados[ativo]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      fechar();
    }
  };

  const mostrarLista = aberto && termo.length > 0;
  const ativoId = resultados[ativo] ? `${idLista}-${ativo}` : undefined;

  return (
    <div ref={caixaRef} className="relative w-full max-w-md">
      <label htmlFor={`${idLista}-campo`} className="sr-only">
        Buscar telas e clientes
      </label>
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" aria-hidden="true" />
      <input
        ref={campoRef}
        id={`${idLista}-campo`}
        type="search"
        role="combobox"
        aria-expanded={mostrarLista}
        aria-controls={idLista}
        aria-activedescendant={mostrarLista ? ativoId : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onKeyDown={teclas}
        placeholder={podeVerPessoas ? "Buscar tela ou cliente…" : "Buscar tela…"}
        className="w-full h-10 pl-9 pr-14 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white placeholder:text-gray-400 focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      {!texto && (
      <kbd className="hidden md:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 text-3xs font-medium text-gray-400 pointer-events-none">
        Ctrl K
      </kbd>
      )}

      {mostrarLista && (
        <ul
          id={idLista}
          role="listbox"
          aria-label="Resultados da busca"
          className="absolute left-0 right-0 mt-2 max-h-96 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-theme-lg py-1 z-50"
        >
          {resultados.map((r, i) => {
            const Icone = r.tipo === "tela" ? FileText : User;
            const primeiroDoTipo = i === 0 || resultados[i - 1].tipo !== r.tipo;
            return (
              <li key={r.id} role="presentation">
                {primeiroDoTipo && (
                  <p className="px-3 pt-2 pb-1 text-2xs font-semibold uppercase tracking-wide text-gray-400" aria-hidden="true">
                    {r.tipo === "tela" ? "Telas" : "Clientes"}
                  </p>
                )}
                <div
                  id={`${idLista}-${i}`}
                  role="option"
                  aria-selected={i === ativo}
                  onMouseEnter={() => setAtivo(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => escolher(r)}
                  className={`flex items-center gap-3 mx-1 px-2 py-2 rounded-lg cursor-pointer ${
                    i === ativo ? "bg-brand-50 dark:bg-brand-500/15" : ""
                  }`}
                >
                  <Icone size={16} className="text-gray-400 flex-shrink-0" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm text-gray-800 dark:text-white truncate">{r.rotulo}</span>
                    {r.detalhe && <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">{r.detalhe}</span>}
                  </span>
                </div>
              </li>
            );
          })}
          {resultados.length === 0 && !buscandoPessoas && (
            <li className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">Nada encontrado para “{termo}”.</li>
          )}
          {buscandoPessoas && (
            <li className="px-3 py-2 text-xs text-gray-400" aria-live="polite">Buscando clientes…</li>
          )}
        </ul>
      )}
    </div>
  );
}
