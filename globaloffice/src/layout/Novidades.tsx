/*
 * Novidades do sistema (histórico de atualizações por versão). O botão do topo ganha um
 * ponto quando há versão que o usuário ainda não viu neste navegador.
 */
import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Janela } from "../components/ui/Janela";
import { modalBoxCls, modalHeaderCls, modalOverlayCls, modalTitleCls } from "../styles/form";
import { useAuth } from "../hooks/useAuth";
import { NOVIDADES } from "../data/novidades";

const CHAVE = "go-novidades-vista";
const ultima = NOVIDADES[0]?.versao ?? "";
const dataBr = (iso: string) => iso.split("-").reverse().join("/");

export default function Novidades() {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [vista, setVista] = useState(() => localStorage.getItem(CHAVE));
  if (!user || !ultima) return null;
  const temNova = vista !== ultima;

  const abrir = () => {
    setAberto(true);
    localStorage.setItem(CHAVE, ultima);
    setVista(ultima);
  };

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label={temNova ? "Novidades do sistema (há novidades)" : "Novidades do sistema"}
        title="Novidades do sistema"
        className="relative flex items-center justify-center w-10 h-10 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        <Sparkles size={18} />
        {temNova && <span aria-hidden="true" className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-600" />}
      </button>
      {aberto && (
        <Janela aoFechar={() => setAberto(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-xl`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Novidades do sistema</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              {NOVIDADES.map((v) => (
                <section key={v.versao} aria-label={`Versão ${v.versao}`}>
                  <h3 className="text-sm font-semibold text-gray-800 dark:text-white">
                    Versão {v.versao} <span className="font-normal text-gray-400">· {dataBr(v.data)}</span>
                  </h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-gray-700 dark:text-gray-300">
                    {v.itens.map((i) => <li key={i}>{i}</li>)}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </Janela>
      )}
    </>
  );
}
