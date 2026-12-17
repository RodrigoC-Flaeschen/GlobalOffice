/*
 * Botão "Registrar ponto" do topo (Administrativo > Controle de Ponto).
 * Abre uma janela com as batidas de hoje e registra uma nova com a hora do servidor.
 * Se o navegador informar a localização, ela vai junto (as Configurações de ponto
 * podem exigir que o ponto seja registrado perto do escritório).
 */
import { useCallback, useState } from "react";
import { Clock, X } from "lucide-react";
import { iconBtnCls, modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls } from "../styles/form";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { Botao } from "../components/ui/Botao";
import { Janela } from "../components/ui/Janela";
import { cn } from "../utils";
import { SITUACOES, corpo, dataBr, type Batida } from "../pages/administrativo/ponto/comum";

interface Hoje { data: string; grade: string | null; batidas: Batida[] }
interface Resultado { hora: string; situacao: string; avisos: string[] }

/** Localização do aparelho, se o usuário permitir; sem ela o ponto é registrado do mesmo jeito. */
function localizacao(): Promise<{ latitude: number; longitude: number } | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

export function RegistrarPonto() {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [hoje, setHoje] = useState<Hoje | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setHoje(corpo<Hoje>(await api.get("/v1/ponto/hoje")));
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setCarregando(false);
    }
  }, []);

  if (!user || !(user.isMasterTenant || user.modules.includes("administrativo"))) return null;

  const abrir = () => {
    setAberto(true);
    setResultado(null);
    setErro("");
    void carregar();
  };

  const registrar = async () => {
    setRegistrando(true);
    setErro("");
    setResultado(null);
    try {
      const local = await localizacao();
      setResultado(corpo<Resultado>(await api.post("/v1/ponto/registrar", local ?? {})));
      void carregar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setRegistrando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        title="Registrar ponto"
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        <Clock size={15} aria-hidden="true" />
        <span className="hidden md:inline">Registrar ponto</span>
        <span className="sr-only md:hidden">Registrar ponto</span>
      </button>

      {aberto && (
        <Janela aoFechar={() => setAberto(false)} className={modalOverlayCls}>
          <div className={cn(modalBoxCls, "max-w-md")}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Registrar ponto</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(false)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4 text-sm">
              {hoje && (
                <p className="text-gray-600 dark:text-gray-300">
                  Hoje, {dataBr(hoje.data)}{hoje.grade ? ` · grade ${hoje.grade}` : " · sem grade de horários"}
                </p>
              )}
              <div>
                <p className="font-medium text-gray-700 dark:text-gray-200 mb-1">Batidas de hoje</p>
                {carregando && !hoje ? (
                  <p className="text-gray-500">Carregando…</p>
                ) : !hoje?.batidas.length ? (
                  <p className="text-gray-500">Nenhuma batida ainda.</p>
                ) : (
                  <ul className="space-y-1" aria-label="Batidas de hoje">
                    {hoje.batidas.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-2">
                        <span className="tabular-nums font-medium">{b.hora}</span>
                        <span className={cn("text-xs", b.situacao === "valida" ? "text-gray-500" : b.situacao === "pendente" ? "text-amber-700" : "text-red-600")}>
                          {SITUACOES[b.situacao]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {resultado && (
                <p role="status" className="rounded-lg bg-green-50 dark:bg-green-900/30 px-3 py-2 text-green-800 dark:text-green-200">
                  Ponto registrado às {resultado.hora}.
                  {resultado.avisos.length > 0 && ` Observação: ${resultado.avisos.join(" e ").toLowerCase()}.`}
                  {resultado.situacao === "pendente" && " Ele só conta na folha depois de autorizado pelo gestor."}
                </p>
              )}
              {erro && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-900/30 px-3 py-2 text-red-700 dark:text-red-200">{erro}</p>}
              <p className="text-2xs text-gray-500">
                A hora é a do servidor. Se o navegador pedir, permita a localização: ela pode ser exigida pelo escritório.
              </p>
            </div>
            <div className={modalFooterCls}>
              <Botao variante="secundario" onClick={() => setAberto(false)}>Fechar</Botao>
              <Botao icone={<Clock size={16} />} carregando={registrando} onClick={registrar}>Registrar agora</Botao>
            </div>
          </div>
        </Janela>
      )}
    </>
  );
}

export default RegistrarPonto;
